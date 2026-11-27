using System.Diagnostics;
using System.IO;
using System.IO.Compression;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text;

namespace PokeXYRandomizer.Services;

public sealed class EngineInfo
{
    public bool Installed { get; init; }
    public string? Version { get; init; }
    public string? JavaVersion { get; init; }
    public string EngineDirectory { get; init; } = "";
    public string? Error { get; init; }
}

public sealed class RomInfo
{
    public bool Ok { get; init; }
    public string? Name { get; init; }
    public string? Code { get; init; }
    public int Generation { get; init; }
    public string? Extension { get; init; }
    public bool Valid { get; init; }
    public string? Error { get; init; }
}

public sealed class EngineService
{
    // Pinned so that the bridge class, settings format and data files always match.
    public const string EngineVersion = "UPR-FVX v1.6.3";
    private const string DownloadUrl =
        "https://github.com/upr-fvx/universal-pokemon-randomizer-fvx/releases/download/vFVX1.6.3/UPR_FVX-v1_6_3-Windows.zip";
    private const string DownloadSha256 =
        "43bf2badbaa06b35bdab10ef438a1b2db4a78dd66d2683ec3c60e1f18edc60e9";

    public string EngineDirectory { get; }
    public string JarPath => Path.Combine(EngineDirectory, "UPR-FVX.jar");
    public string BridgeDirectory => Path.Combine(AppContext.BaseDirectory, "Bridge");
    public string JavaPath => Path.Combine(EngineDirectory, "java", "bin", "java.exe");

    public EngineService()
    {
        EngineDirectory = Path.Combine(AppContext.BaseDirectory, "engine");
    }

    public bool IsInstalled =>
        File.Exists(JarPath) &&
        File.Exists(JavaPath) &&
        File.Exists(Path.Combine(BridgeDirectory, "app", "UprBridge.class"));

    public async Task<EngineInfo> GetStatusAsync(CancellationToken ct = default)
    {
        if (!IsInstalled)
        {
            return new EngineInfo
            {
                Installed = false,
                EngineDirectory = EngineDirectory,
                Error = "The randomizer engine is not installed yet."
            };
        }

        string? javaVersion = null;
        string? error = null;
        try
        {
            var psi = new ProcessStartInfo(JavaPath)
            {
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            psi.ArgumentList.Add("-version");
            using var process = Process.Start(psi);
            if (process is null)
            {
                error = "Could not start the bundled Java runtime.";
            }
            else
            {
                var stdout = await process.StandardOutput.ReadToEndAsync(ct);
                var stderr = await process.StandardError.ReadToEndAsync(ct);
                await process.WaitForExitAsync(ct);
                var text = string.IsNullOrWhiteSpace(stderr) ? stdout : stderr;
                javaVersion = text.Split('\n').FirstOrDefault()?.Trim();
                if (process.ExitCode != 0)
                {
                    error = "The bundled Java runtime did not start correctly.";
                }
            }
        }
        catch (Exception ex)
        {
            error = ex.Message;
        }

        return new EngineInfo
        {
            Installed = error is null,
            Version = EngineVersion,
            JavaVersion = javaVersion,
            EngineDirectory = EngineDirectory,
            Error = error
        };
    }

    public async Task InstallAsync(IProgress<(string Message, double Percent)> progress, CancellationToken ct)
    {
        Directory.CreateDirectory(EngineDirectory);

        var tempRoot = Path.Combine(Path.GetTempPath(), "xylab-engine-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(tempRoot);
        var zipPath = Path.Combine(tempRoot, "engine.zip");

        try
        {
            progress.Report(("Connecting to GitHub…", 0));
            using var http = new HttpClient { Timeout = TimeSpan.FromMinutes(10) };
            http.DefaultRequestHeaders.UserAgent.ParseAdd("XYLab/1.0");
            using var response = await http.GetAsync(DownloadUrl, HttpCompletionOption.ResponseHeadersRead, ct);
            response.EnsureSuccessStatusCode();

            var total = response.Content.Headers.ContentLength ?? 0;
            await using (var source = await response.Content.ReadAsStreamAsync(ct))
            await using (var target = File.Create(zipPath))
            {
                var buffer = new byte[1024 * 128];
                long readTotal = 0;
                int read;
                while ((read = await source.ReadAsync(buffer, ct)) > 0)
                {
                    await target.WriteAsync(buffer.AsMemory(0, read), ct);
                    readTotal += read;
                    var percent = total > 0 ? Math.Min(92, readTotal * 92.0 / total) : 0;
                    progress.Report(($"Downloading engine… {readTotal / 1024 / 1024} MB", percent));
                }
            }

            progress.Report(("Verifying download…", 93));
            await using (var stream = File.OpenRead(zipPath))
            {
                var hash = await SHA256.HashDataAsync(stream, ct);
                var actual = Convert.ToHexString(hash).ToLowerInvariant();
                if (!string.Equals(actual, DownloadSha256, StringComparison.OrdinalIgnoreCase))
                {
                    throw new InvalidOperationException(
                        "The engine download failed its integrity check. Please try again.");
                }
            }

            progress.Report(("Unpacking engine…", 95));
            var extractDir = Path.Combine(tempRoot, "extract");
            ZipFile.ExtractToDirectory(zipPath, extractDir);

            // Copy over the top of the engine folder, preserving the bridge classes.
            CopyDirectory(extractDir, EngineDirectory);

            var marker = Path.Combine(EngineDirectory, "engine-version.txt");
            await File.WriteAllTextAsync(marker, EngineVersion + Environment.NewLine + DownloadSha256, ct);
            progress.Report(("Engine ready.", 100));
        }
        finally
        {
            try
            {
                if (Directory.Exists(tempRoot))
                {
                    Directory.Delete(tempRoot, true);
                }
            }
            catch
            {
                // Not important if temp cleanup fails.
            }
        }
    }

    private static void CopyDirectory(string source, string destination)
    {
        Directory.CreateDirectory(destination);
        foreach (var dir in Directory.GetDirectories(source, "*", SearchOption.AllDirectories))
        {
            Directory.CreateDirectory(Path.Combine(destination, Path.GetRelativePath(source, dir)));
        }
        foreach (var file in Directory.GetFiles(source, "*", SearchOption.AllDirectories))
        {
            var target = Path.Combine(destination, Path.GetRelativePath(source, file));
            Directory.CreateDirectory(Path.GetDirectoryName(target)!);
            File.Copy(file, target, true);
        }
    }

    public async Task<RomInfo> InspectRomAsync(string romPath, CancellationToken ct = default)
    {
        if (!IsInstalled)
        {
            return new RomInfo { Ok = false, Error = "Engine is not installed." };
        }

        try
        {
            var psi = new ProcessStartInfo(JavaPath)
            {
                WorkingDirectory = EngineDirectory,
                RedirectStandardOutput = true,
                RedirectStandardError = true,
                UseShellExecute = false,
                CreateNoWindow = true
            };
            psi.ArgumentList.Add("-Xmx2048M");
            psi.ArgumentList.Add("-cp");
            psi.ArgumentList.Add($"{JarPath};{BridgeDirectory}");
            psi.ArgumentList.Add("app.UprBridge");
            psi.ArgumentList.Add("inspect");
            psi.ArgumentList.Add(romPath);

            using var process = Process.Start(psi);
            if (process is null)
            {
                return new RomInfo { Ok = false, Error = "Could not start the engine." };
            }

            var stdoutTask = process.StandardOutput.ReadToEndAsync(ct);
            var stderrTask = process.StandardError.ReadToEndAsync(ct);
            using var cancelRegistration = ct.Register(() =>
            {
                try
                {
                    if (!process.HasExited) process.Kill(true);
                }
                catch
                {
                    // Process may already be gone.
                }
            });
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(90));

            try
            {
                await process.WaitForExitAsync(timeout.Token);
            }
            catch (OperationCanceledException)
            {
                try { process.Kill(true); } catch { }
                return new RomInfo { Ok = false, Error = "Timed out while opening the ROM." };
            }

            var stdout = await stdoutTask;
            var stderr = await stderrTask;
            var values = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var line in stdout.Split('\n'))
            {
                var idx = line.IndexOf('=');
                if (idx > 0)
                {
                    values[line[..idx].Trim()] = line[(idx + 1)..].Trim();
                }
            }

            if (!values.TryGetValue("ok", out var ok) || ok != "1")
            {
                var error = values.GetValueOrDefault("error")
                            ?? stderr.Split('\n').FirstOrDefault(l => !string.IsNullOrWhiteSpace(l))
                            ?? "The file was not recognized as a decrypted 3DS Pokémon game.";
                return new RomInfo { Ok = false, Error = error.Trim() };
            }

            return new RomInfo
            {
                Ok = true,
                Name = values.GetValueOrDefault("name"),
                Code = values.GetValueOrDefault("code"),
                Generation = int.TryParse(values.GetValueOrDefault("generation"), out var gen) ? gen : 0,
                Extension = values.GetValueOrDefault("extension"),
                Valid = values.GetValueOrDefault("valid") == "true"
            };
        }
        catch (Exception ex)
        {
            return new RomInfo { Ok = false, Error = ex.Message };
        }
    }
}
