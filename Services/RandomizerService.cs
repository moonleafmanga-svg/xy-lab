using System.Diagnostics;
using System.IO;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;

namespace PokeXYRandomizer.Services;

public sealed class RandomizerRequest
{
    public required string RomPath { get; init; }
    public string? UpdatePath { get; init; }
    public required string OutputDirectory { get; init; }
    public required Dictionary<string, string> Values { get; init; }
    public string? Seed { get; init; }
}

public sealed class RandomizerResult
{
    public bool Success { get; init; }
    public string? Error { get; init; }
    public string? LayeredFsPath { get; init; }
    public string? TitleId { get; init; }
    public long Seed { get; init; }
    public string? SettingsString { get; init; }
    public string? LogPath { get; init; }
    public TimeSpan Elapsed { get; init; }
}

public sealed class RandomizerService
{
    private readonly EngineService _engine;
    private static readonly Regex TitleIdRegex = new("^[0-9A-Fa-f]{16}$", RegexOptions.Compiled);

    public RandomizerService(EngineService engine)
    {
        _engine = engine;
    }

    public async Task<RandomizerResult> RunAsync(
        RandomizerRequest request,
        IProgress<string> log,
        CancellationToken ct)
    {
        var started = Stopwatch.StartNew();
        if (!_engine.IsInstalled)
        {
            return new RandomizerResult { Success = false, Error = "The randomizer engine is not installed." };
        }

        if (!File.Exists(request.RomPath))
        {
            return new RandomizerResult { Success = false, Error = "The selected ROM file no longer exists." };
        }

        if (request.UpdatePath is not null && !File.Exists(request.UpdatePath))
        {
            return new RandomizerResult { Success = false, Error = "The selected update file no longer exists." };
        }

        try
        {
            Directory.CreateDirectory(request.OutputDirectory);
        }
        catch (Exception ex)
        {
            return new RandomizerResult
            {
                Success = false,
                Error = "Could not create the output folder: " + ex.Message
            };
        }

        var work = Path.Combine(Path.GetTempPath(), "xylab-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(work);
        var valuesPath = Path.Combine(work, "values.txt");
        var settingsPath = Path.Combine(work, "settings.rnqs");

        var seed = ParseSeed(request.Seed) ?? GenerateSeed();
        var settingsString = "";
        var outputLog = new StringBuilder();

        try
        {
            log.Report("Preparing settings…");
            var lines = new List<string> { "romName=Pokemon X/Y" };
            foreach (var pair in request.Values.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                var key = pair.Key.Trim();
                if (key.Length == 0 || key.Contains('=') || key.Contains('\n') || key.Contains('\r'))
                {
                    continue;
                }
                var value = (pair.Value ?? "").Replace("\r", "").Replace("\n", "");
                lines.Add(key + "=" + value);
            }
            await File.WriteAllLinesAsync(valuesPath, lines, new UTF8Encoding(false), ct);

            log.Report("Encoding settings for UPR-FVX…");
            var bridge = await RunProcessAsync(
                _engine.JavaPath,
                new[]
                {
                    "-Xmx1024M", "-cp", $"{_engine.JarPath};{_engine.BridgeDirectory}",
                    "app.UprBridge", "write", valuesPath, settingsPath
                },
                _engine.EngineDirectory,
                line => { },
                ct);

            outputLog.AppendLine(bridge.StdOut);
            if (!bridge.Success || !File.Exists(settingsPath))
            {
                var err = FirstError(bridge.StdErr) ?? FirstError(bridge.StdOut)
                          ?? "The engine could not encode these settings.";
                return new RandomizerResult
                {
                    Success = false,
                    Error = err,
                    Seed = seed,
                    Elapsed = started.Elapsed
                };
            }

            settingsString = bridge.StdOut.Trim();
            log.Report($"Settings ready. Seed: {seed}");

            var logPath = Path.Combine(
                request.OutputDirectory,
                $"xy-randomizer-{DateTime.Now:yyyyMMdd-HHmmss}.log");
            var cliArgs = new List<string>
            {
                "-Xmx4096M", "-cp", $"{_engine.JarPath};{_engine.BridgeDirectory}",
                "app.CliLauncher",
                "-i", request.RomPath,
                "-o", request.OutputDirectory,
                "-s", settingsPath,
                "-z", seed.ToString(),
                "-d"
            };
            if (!string.IsNullOrWhiteSpace(request.UpdatePath))
            {
                cliArgs.Add("-u");
                cliArgs.Add(request.UpdatePath);
            }

            log.Report("Opening ROM and applying randomization. This can take a few minutes…");
            var cli = await RunProcessAsync(
                _engine.JavaPath,
                cliArgs,
                _engine.EngineDirectory,
                line =>
                {
                    var clean = CleanLogLine(line);
                    if (clean.Length > 0 && clean.Length < 500)
                    {
                        log.Report(clean);
                    }
                },
                ct);

            outputLog.AppendLine("--- UPR-FVX stdout ---");
            outputLog.AppendLine(cli.StdOut);
            outputLog.AppendLine("--- UPR-FVX stderr ---");
            outputLog.AppendLine(cli.StdErr);

            try
            {
                var header = new StringBuilder();
                header.AppendLine($"XY Lab randomizer log — {DateTimeOffset.Now:yyyy-MM-dd HH:mm:ss zzz}");
                header.AppendLine($"Engine: {EngineService.EngineVersion}");
                header.AppendLine($"ROM: {Path.GetFileName(request.RomPath)}");
                header.AppendLine($"Update: {(string.IsNullOrWhiteSpace(request.UpdatePath) ? "(none)" : Path.GetFileName(request.UpdatePath))}");
                header.AppendLine($"Seed: {seed}");
                header.AppendLine($"Settings: {settingsString}");
                header.AppendLine();
                header.Append(outputLog);
                await File.WriteAllTextAsync(logPath, header.ToString(), new UTF8Encoding(false), ct);
            }
            catch
            {
                logPath = "";
            }

            if (!cli.Success)
            {
                var err = FirstError(cli.StdErr) ?? FirstError(cli.StdOut) ?? "Randomization failed.";
                return new RandomizerResult
                {
                    Success = false,
                    Error = err,
                    Seed = seed,
                    SettingsString = settingsString,
                    LogPath = string.IsNullOrEmpty(logPath) ? null : logPath,
                    Elapsed = started.Elapsed
                };
            }

            var titleFolder = FindTitleFolder(request.OutputDirectory);
            if (titleFolder is null)
            {
                return new RandomizerResult
                {
                    Success = false,
                    Error = "Randomization finished, but no LayeredFS title folder was found in the output directory.",
                    Seed = seed,
                    SettingsString = settingsString,
                    LogPath = string.IsNullOrEmpty(logPath) ? null : logPath,
                    Elapsed = started.Elapsed
                };
            }
            log.Report("Done.");
            return new RandomizerResult
            {
                Success = true,
                LayeredFsPath = titleFolder,
                TitleId = titleFolder is null ? null : Path.GetFileName(titleFolder),
                Seed = seed,
                SettingsString = settingsString,
                LogPath = string.IsNullOrEmpty(logPath) ? null : logPath,
                Elapsed = started.Elapsed
            };
        }
        catch (OperationCanceledException)
        {
            return new RandomizerResult
            {
                Success = false,
                Error = "Randomization was cancelled.",
                Seed = seed,
                SettingsString = settingsString,
                Elapsed = started.Elapsed
            };
        }
        catch (Exception ex)
        {
            return new RandomizerResult
            {
                Success = false,
                Error = ex.Message,
                Seed = seed,
                SettingsString = settingsString,
                Elapsed = started.Elapsed
            };
        }
        finally
        {
            try
            {
                if (Directory.Exists(work))
                {
                    Directory.Delete(work, true);
                }
            }
            catch
            {
                // Best effort cleanup only.
            }
        }
    }

    public async Task<(bool Ok, string? Error)> EncodeSettingsAsync(
        Dictionary<string, string> values,
        string outputPath,
        CancellationToken ct)
    {
        if (!_engine.IsInstalled)
        {
            return (false, "The randomizer engine is not installed.");
        }

        var work = Path.Combine(Path.GetTempPath(), "xylab-settings-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(work);
        try
        {
            var valuesPath = Path.Combine(work, "values.txt");
            var lines = new List<string> { "romName=Pokemon X/Y" };
            foreach (var pair in values.OrderBy(p => p.Key, StringComparer.Ordinal))
            {
                var key = pair.Key.Trim();
                if (key.Length == 0 || key.Contains('=') || key.Contains('\n') || key.Contains('\r'))
                {
                    continue;
                }
                lines.Add(key + "=" + (pair.Value ?? "").Replace("\r", "").Replace("\n", ""));
            }
            await File.WriteAllLinesAsync(valuesPath, lines, new UTF8Encoding(false), ct);

            var result = await RunProcessAsync(
                _engine.JavaPath,
                new[]
                {
                    "-Xmx1024M", "-cp", $"{_engine.JarPath};{_engine.BridgeDirectory}",
                    "app.UprBridge", "write", valuesPath, outputPath
                },
                _engine.EngineDirectory,
                _ => { },
                ct);

            return result.Success
                ? (true, null)
                : (false, FirstError(result.StdErr) ?? FirstError(result.StdOut) ?? "Could not encode settings.");
        }
        catch (Exception ex)
        {
            return (false, ex.Message);
        }
        finally
        {
            try
            {
                if (Directory.Exists(work)) Directory.Delete(work, true);
            }
            catch { }
        }
    }

    public async Task<(bool Ok, Dictionary<string, string>? Values, string? Error)> DecodeSettingsAsync(
        string inputPath,
        CancellationToken ct)
    {
        if (!_engine.IsInstalled)
        {
            return (false, null, "The randomizer engine is not installed.");
        }

        try
        {
            var result = await RunProcessAsync(
                _engine.JavaPath,
                new[]
                {
                    "-Xmx1024M", "-cp", $"{_engine.JarPath};{_engine.BridgeDirectory}",
                    "app.UprBridge", "dump", inputPath
                },
                _engine.EngineDirectory,
                _ => { },
                ct);

            if (!result.Success)
            {
                return (false, null, FirstError(result.StdErr) ?? FirstError(result.StdOut) ?? "Could not read settings.");
            }

            var values = new Dictionary<string, string>(StringComparer.Ordinal);
            foreach (var line in result.StdOut.Split('\n'))
            {
                var idx = line.IndexOf('=');
                if (idx > 0)
                {
                    values[line[..idx].Trim()] = line[(idx + 1)..].Trim();
                }
            }
            return (true, values, null);
        }
        catch (Exception ex)
        {
            return (false, null, ex.Message);
        }
    }

    private static string? FindTitleFolder(string outputDirectory)
    {
        try
        {
            if (!Directory.Exists(outputDirectory))
            {
                return null;
            }
            var matches = Directory.GetDirectories(outputDirectory)
                .Where(d => TitleIdRegex.IsMatch(Path.GetFileName(d)))
                .OrderByDescending(Directory.GetLastWriteTimeUtc)
                .ToList();
            return matches.FirstOrDefault();
        }
        catch
        {
            return null;
        }
    }

    private static long? ParseSeed(string? seed)
    {
        if (string.IsNullOrWhiteSpace(seed))
        {
            return null;
        }
        return long.TryParse(seed.Trim(), out var parsed) ? parsed : null;
    }

    private static long GenerateSeed()
    {
        Span<byte> bytes = stackalloc byte[8];
        RandomNumberGenerator.Fill(bytes);
        return BitConverter.ToInt64(bytes) & 0x7FFFFFFFFFFFFFFF;
    }

    private static string CleanLogLine(string line)
    {
        var clean = line.Trim();
        if (clean.StartsWith("Picked up JAVA_TOOL_OPTIONS", StringComparison.OrdinalIgnoreCase))
        {
            return "";
        }
        return clean;
    }

    private static string? FirstError(string text)
    {
        if (string.IsNullOrWhiteSpace(text))
        {
            return null;
        }
        var lines = text.Split('\n')
            .Select(l => l.Trim())
            .Where(l => l.Length > 0)
            .ToList();
        return lines.FirstOrDefault(l => l.StartsWith("ERROR:", StringComparison.OrdinalIgnoreCase))
               ?? lines.FirstOrDefault(l => l.Contains("Exception", StringComparison.OrdinalIgnoreCase))
               ?? lines.FirstOrDefault();
    }

    private sealed record ProcessResult(bool Success, string StdOut, string StdErr);

    private static async Task<ProcessResult> RunProcessAsync(
        string fileName,
        IEnumerable<string> args,
        string workingDirectory,
        Action<string> onLine,
        CancellationToken ct)
    {
        var psi = new ProcessStartInfo(fileName)
        {
            WorkingDirectory = workingDirectory,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            UseShellExecute = false,
            CreateNoWindow = true,
            StandardOutputEncoding = Encoding.UTF8,
            StandardErrorEncoding = Encoding.UTF8
        };
        foreach (var arg in args)
        {
            psi.ArgumentList.Add(arg);
        }

        using var process = new Process { StartInfo = psi };
        var stdout = new StringBuilder();
        var stderr = new StringBuilder();
        process.OutputDataReceived += (_, e) =>
        {
            if (e.Data is null) return;
            stdout.AppendLine(e.Data);
            onLine(e.Data);
        };
        process.ErrorDataReceived += (_, e) =>
        {
            if (e.Data is null) return;
            stderr.AppendLine(e.Data);
            onLine(e.Data);
        };

        if (!process.Start())
        {
            return new ProcessResult(false, "", "Could not start the Java runtime.");
        }
        process.BeginOutputReadLine();
        process.BeginErrorReadLine();

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromMinutes(12));
        using var registration = timeout.Token.Register(() =>
        {
            try
            {
                if (!process.HasExited)
                {
                    process.Kill(true);
                }
            }
            catch
            {
                // Process may already be gone.
            }
        });

        try
        {
            await process.WaitForExitAsync(timeout.Token);
        }
        catch (OperationCanceledException)
        {
            try
            {
                if (!process.HasExited) process.Kill(true);
            }
            catch { }
            if (ct.IsCancellationRequested)
            {
                throw;
            }
            return new ProcessResult(
                false,
                stdout.ToString(),
                stderr.ToString() + Environment.NewLine + "The randomizer timed out after 12 minutes.");
        }

        // Ensure async output callbacks have drained.
        process.WaitForExit();
        return new ProcessResult(process.ExitCode == 0, stdout.ToString(), stderr.ToString());
    }
}
