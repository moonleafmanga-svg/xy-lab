using System.Diagnostics;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using System.Windows;
using Microsoft.Web.WebView2.Core;
using Microsoft.Win32;
using PokeXYRandomizer.Services;

namespace PokeXYRandomizer;

public partial class MainWindow : Window
{
    private static readonly HashSet<string> RomExtensions = new(StringComparer.OrdinalIgnoreCase)
    {
        ".3ds", ".cci", ".cia", ".cxi", ".app"
    };

    private readonly EngineService _engine = new();
    private readonly RandomizerService _randomizer;
    private CancellationTokenSource? _runCts;
    private CancellationTokenSource? _inspectCts;
    private bool _webReady;

    public MainWindow()
    {
        InitializeComponent();
        _randomizer = new RandomizerService(_engine);
        FitToWorkArea();
        SetDarkTitleBar();
    }

    private void FitToWorkArea()
    {
        var work = SystemParameters.WorkArea;
        Width = Math.Min(Width, Math.Max(MinWidth, work.Width - 32));
        Height = Math.Min(Height, Math.Max(MinHeight, work.Height - 32));
    }

    private async void OnLoaded(object sender, RoutedEventArgs e)
    {
        try
        {
            var webRoot = Path.Combine(AppContext.BaseDirectory, "Web");
            if (!File.Exists(Path.Combine(webRoot, "index.html")))
            {
                throw new InvalidOperationException("The Web UI files are missing from the app folder.");
            }

            var userData = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "XYLab", "KalosWebView2");
            Directory.CreateDirectory(userData);

            var env = await CoreWebView2Environment.CreateAsync(null, userData);
            await Web.EnsureCoreWebView2Async(env);

            Web.CoreWebView2.SetVirtualHostNameToFolderMapping(
                "app.local", webRoot, CoreWebView2HostResourceAccessKind.Allow);
            Web.CoreWebView2.Settings.AreDevToolsEnabled = true;
            Web.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            Web.CoreWebView2.Settings.IsStatusBarEnabled = false;
            Web.CoreWebView2.Settings.AreBrowserAcceleratorKeysEnabled = true;
            Web.CoreWebView2.Settings.IsZoomControlEnabled = false;
            Web.CoreWebView2.Settings.IsPinchZoomEnabled = false;
            Web.CoreWebView2.Settings.IsSwipeNavigationEnabled = false;

            Web.CoreWebView2.WebMessageReceived += OnWebMessage;
            Web.CoreWebView2.NavigationStarting += OnNavigationStarting;
            Web.CoreWebView2.NewWindowRequested += OnNewWindowRequested;
            Web.CoreWebView2.ProcessFailed += OnProcessFailed;

            var startView = Environment.GetEnvironmentVariable("XYLAB_VIEW");
            var startSection = Environment.GetEnvironmentVariable("XYLAB_SECTION");
            var url = "https://app.local/index.html";
            if (!string.IsNullOrWhiteSpace(startView))
            {
                url += "?view=" + Uri.EscapeDataString(startView);
                if (!string.IsNullOrWhiteSpace(startSection))
                {
                    url += "&section=" + Uri.EscapeDataString(startSection);
                }
            }
            Web.CoreWebView2.Navigate(url);
            _webReady = true;
        }
        catch (Exception ex)
        {
            Fallback.Visibility = Visibility.Visible;
            MessageBox.Show(
                this,
                "XY Lab could not start its UI.\n\n" + ex.Message +
                "\n\nPlease install the Microsoft Edge WebView2 Runtime and try again.",
                "XY Lab", MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }

    private void OnWebMessage(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
    {
        try
        {
            using var doc = JsonDocument.Parse(e.WebMessageAsJson);
            var root = doc.RootElement;
            if (!root.TryGetProperty("cmd", out var cmdElement))
            {
                return;
            }
            var cmd = cmdElement.GetString() ?? "";
            var payload = root.TryGetProperty("payload", out var p) ? p : default;

            switch (cmd)
            {
                case "ready":
                    _ = SendInitialStateAsync();
                    break;
                case "chooseRom":
                    ChooseRom();
                    break;
                case "chooseUpdate":
                    ChooseUpdate();
                    break;
                case "chooseOutput":
                    ChooseOutput();
                    break;
                case "start":
                    StartRandomization(payload);
                    break;
                case "cancel":
                    CancelRandomization();
                    break;
                case "openPath":
                    OpenPath(GetString(payload, "path"));
                    break;
                case "openUrl":
                    OpenUrl(GetString(payload, "url"));
                    break;
                case "copy":
                    CopyText(GetString(payload, "text"));
                    break;
                case "savePreset":
                    SavePreset(payload);
                    break;
                case "loadPreset":
                    LoadPreset();
                    break;
                case "importRnqs":
                    ImportRnqs();
                    break;
                case "exportRnqs":
                    ExportRnqs(payload);
                    break;
                case "installEngine":
                    _ = InstallEngineAsync();
                    break;
                case "refreshEngine":
                    _ = SendEngineStatusAsync();
                    break;
                case "minimize":
                    WindowState = WindowState.Minimized;
                    break;
                case "maximize":
                    WindowState = WindowState == WindowState.Maximized
                        ? WindowState.Normal
                        : WindowState.Maximized;
                    break;
                case "close":
                    Close();
                    break;
            }
        }
        catch (Exception ex)
        {
            Post(new { type = "toast", kind = "error", message = ex.Message });
        }
    }

    private async Task SendInitialStateAsync()
    {
        var defaultOutput = Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
            "XY Lab");
        Post(new
        {
            type = "init",
            appVersion = "1.0.1",
            engineVersion = EngineService.EngineVersion,
            defaultOutput,
            defaultSeed = "",
            docs = defaultOutput
        });
        await SendEngineStatusAsync();
    }

    private async Task SendEngineStatusAsync()
    {
        var info = await _engine.GetStatusAsync();
        Post(new
        {
            type = "engine",
            installed = info.Installed,
            version = info.Version,
            javaVersion = info.JavaVersion,
            engineDirectory = info.EngineDirectory,
            error = info.Error
        });
    }

    private async Task InstallEngineAsync()
    {
        if (_engine.IsInstalled)
        {
            await SendEngineStatusAsync();
            Post(new { type = "toast", kind = "info", message = "The engine is already installed." });
            return;
        }

        try
        {
            Post(new { type = "engineInstallStarted" });
            var progress = new Progress<(string Message, double Percent)>(p =>
                Post(new { type = "engineInstallProgress", message = p.Message, percent = p.Percent }));
            await _engine.InstallAsync(progress, CancellationToken.None);
            Post(new { type = "engineInstallFinished", success = true });
            await SendEngineStatusAsync();
        }
        catch (Exception ex)
        {
            Post(new { type = "engineInstallFinished", success = false, error = ex.Message });
        }
    }

    private void ChooseRom()
    {
        var dialog = new OpenFileDialog
        {
            Title = "Select your decrypted Pokémon X/Y dump",
            Filter = "Nintendo 3DS images|*.3ds;*.cci;*.cia;*.cxi;*.app|All files|*.*",
            CheckFileExists = true,
            Multiselect = false
        };
        if (dialog.ShowDialog(this) == true)
        {
            _ = SelectRomAsync(dialog.FileName);
        }
    }

    private async Task SelectRomAsync(string path)
    {
        if (!File.Exists(path))
        {
            return;
        }
        if (!RomExtensions.Contains(Path.GetExtension(path)))
        {
            Post(new
            {
                type = "toast",
                kind = "error",
                message = "That does not look like a 3DS image. Use a decrypted .3ds, .cci, .cia, .cxi or .app file."
            });
            return;
        }

        var info = new FileInfo(path);
        Post(new
        {
            type = "romSelected",
            path = info.FullName,
            name = info.Name,
            size = info.Length,
            folder = info.DirectoryName
        });

        _inspectCts?.Cancel();
        var cts = new CancellationTokenSource();
        _inspectCts = cts;
        Post(new { type = "romInspecting" });
        try
        {
            var rom = await _engine.InspectRomAsync(path, cts.Token);
            if (!cts.IsCancellationRequested)
            {
                Post(new
                {
                    type = "romInfo",
                    ok = rom.Ok,
                    name = rom.Name,
                    code = rom.Code,
                    generation = rom.Generation,
                    valid = rom.Valid,
                    error = rom.Error
                });
            }
        }
        finally
        {
            if (ReferenceEquals(_inspectCts, cts))
            {
                _inspectCts = null;
            }
            cts.Dispose();
        }
    }

    private void ChooseUpdate()
    {
        var dialog = new OpenFileDialog
        {
            Title = "Select the matching decrypted game update (optional)",
            Filter = "Nintendo 3DS images|*.cia;*.cxi;*.app;*.3ds;*.cci|All files|*.*",
            CheckFileExists = true,
            Multiselect = false
        };
        if (dialog.ShowDialog(this) == true)
        {
            var info = new FileInfo(dialog.FileName);
            Post(new
            {
                type = "updateSelected",
                path = info.FullName,
                name = info.Name,
                size = info.Length
            });
        }
    }

    private void ChooseOutput()
    {
        var dialog = new OpenFolderDialog
        {
            Title = "Choose where the LayeredFS patch should be written",
            Multiselect = false
        };
        if (dialog.ShowDialog(this) == true)
        {
            Post(new { type = "outputSelected", path = dialog.FolderName });
        }
    }

    private async void StartRandomization(JsonElement payload)
    {
        if (_runCts is not null)
        {
            Post(new { type = "toast", kind = "info", message = "A randomization is already running." });
            return;
        }

        var rom = GetString(payload, "rom");
        var update = GetString(payload, "update");
        var output = GetString(payload, "output");
        var seed = GetString(payload, "seed");

        if (string.IsNullOrWhiteSpace(rom) || !File.Exists(rom))
        {
            Post(new { type = "toast", kind = "error", message = "Choose your decrypted X/Y ROM first." });
            return;
        }
        if (string.IsNullOrWhiteSpace(output))
        {
            Post(new { type = "toast", kind = "error", message = "Choose an output folder first." });
            return;
        }

        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        if (payload.TryGetProperty("values", out var valuesElement) &&
            valuesElement.ValueKind == JsonValueKind.Object)
        {
            foreach (var prop in valuesElement.EnumerateObject())
            {
                values[prop.Name] = prop.Value.ValueKind == JsonValueKind.String
                    ? prop.Value.GetString() ?? ""
                    : prop.Value.GetRawText();
            }
        }

        if (!_engine.IsInstalled)
        {
            Post(new { type = "toast", kind = "error", message = "Install the engine before randomizing." });
            return;
        }

        _runCts = new CancellationTokenSource();
        Post(new { type = "runStarted" });

        try
        {
            var progress = new Progress<string>(line =>
                Post(new { type = "log", line }));
            var request = new RandomizerRequest
            {
                RomPath = rom,
                UpdatePath = string.IsNullOrWhiteSpace(update) ? null : update,
                OutputDirectory = output,
                Values = values,
                Seed = string.IsNullOrWhiteSpace(seed) ? null : seed
            };

            var result = await Task.Run(() => _randomizer.RunAsync(request, progress, _runCts.Token));
            Post(new
            {
                type = "runFinished",
                success = result.Success,
                error = result.Error,
                layeredFsPath = result.LayeredFsPath,
                titleId = result.TitleId,
                seed = result.Seed,
                settingsString = result.SettingsString,
                logPath = result.LogPath,
                elapsedSeconds = result.Elapsed.TotalSeconds
            });
        }
        catch (Exception ex)
        {
            Post(new { type = "runFinished", success = false, error = ex.Message });
        }
        finally
        {
            _runCts.Dispose();
            _runCts = null;
        }
    }

    private void CancelRandomization()
    {
        if (_runCts is null)
        {
            return;
        }
        _runCts.Cancel();
        Post(new { type = "log", line = "Cancelling…" });
    }

    private void SavePreset(JsonElement payload)
    {
        var json = GetString(payload, "json");
        var suggested = GetString(payload, "name");
        if (string.IsNullOrWhiteSpace(suggested))
        {
            suggested = "my-xy-settings";
        }
        if (!suggested.EndsWith(".xylab.json", StringComparison.OrdinalIgnoreCase))
        {
            suggested += ".xylab.json";
        }

        var dialog = new SaveFileDialog
        {
            Title = "Save XY Lab preset",
            Filter = "XY Lab preset|*.xylab.json|JSON|*.json",
            FileName = suggested,
            AddExtension = true
        };
        if (dialog.ShowDialog(this) != true)
        {
            return;
        }
        try
        {
            File.WriteAllText(dialog.FileName, json, new UTF8Encoding(false));
            Post(new { type = "toast", kind = "success", message = "Preset saved." });
        }
        catch (Exception ex)
        {
            Post(new { type = "toast", kind = "error", message = "Could not save preset: " + ex.Message });
        }
    }

    private void LoadPreset()
    {
        var dialog = new OpenFileDialog
        {
            Title = "Load XY Lab preset",
            Filter = "XY Lab preset|*.xylab.json;*.json|All files|*.*",
            CheckFileExists = true
        };
        if (dialog.ShowDialog(this) != true)
        {
            return;
        }
        try
        {
            var json = File.ReadAllText(dialog.FileName);
            Post(new { type = "presetLoaded", json });
        }
        catch (Exception ex)
        {
            Post(new { type = "toast", kind = "error", message = "Could not load preset: " + ex.Message });
        }
    }

    private async void ImportRnqs()
    {
        var dialog = new OpenFileDialog
        {
            Title = "Import UPR settings",
            Filter = "UPR settings|*.rnqs|All files|*.*",
            CheckFileExists = true
        };
        if (dialog.ShowDialog(this) != true)
        {
            return;
        }

        Post(new { type = "toast", kind = "info", message = "Reading UPR settings…" });
        try
        {
            var (ok, values, error) = await _randomizer.DecodeSettingsAsync(dialog.FileName, CancellationToken.None);
            if (!ok)
            {
                Post(new { type = "toast", kind = "error", message = error ?? "Could not read that settings file." });
                return;
            }
            Post(new { type = "settingsImported", values });
        }
        catch (Exception ex)
        {
            Post(new { type = "toast", kind = "error", message = ex.Message });
        }
    }

    private async void ExportRnqs(JsonElement payload)
    {
        var values = ReadValues(payload);
        var dialog = new SaveFileDialog
        {
            Title = "Export settings for UPR-FVX",
            Filter = "UPR settings|*.rnqs",
            FileName = "xy-lab-settings.rnqs",
            AddExtension = true
        };
        if (dialog.ShowDialog(this) != true)
        {
            return;
        }

        try
        {
            var (ok, error) = await _randomizer.EncodeSettingsAsync(values, dialog.FileName, CancellationToken.None);
            if (!ok)
            {
                Post(new { type = "toast", kind = "error", message = error ?? "Could not export settings." });
                return;
            }
            Post(new { type = "toast", kind = "success", message = "Settings exported. You can share this .rnqs file with UPR users." });
        }
        catch (Exception ex)
        {
            Post(new { type = "toast", kind = "error", message = ex.Message });
        }
    }

    private static Dictionary<string, string> ReadValues(JsonElement payload)
    {
        var values = new Dictionary<string, string>(StringComparer.Ordinal);
        if (payload.ValueKind == JsonValueKind.Object &&
            payload.TryGetProperty("values", out var valuesElement) &&
            valuesElement.ValueKind == JsonValueKind.Object)
        {
            foreach (var prop in valuesElement.EnumerateObject())
            {
                values[prop.Name] = prop.Value.ValueKind == JsonValueKind.String
                    ? prop.Value.GetString() ?? ""
                    : prop.Value.GetRawText();
            }
        }
        return values;
    }

    private static string GetString(JsonElement payload, string name)
    {
        if (payload.ValueKind == JsonValueKind.Object &&
            payload.TryGetProperty(name, out var value))
        {
            return value.ValueKind == JsonValueKind.String
                ? value.GetString() ?? ""
                : value.GetRawText();
        }
        return "";
    }

    private void OpenPath(string path)
    {
        if (string.IsNullOrWhiteSpace(path))
        {
            return;
        }
        try
        {
            if (Directory.Exists(path))
            {
                Process.Start(new ProcessStartInfo("explorer.exe", $"\"{path}\"") { UseShellExecute = true });
            }
            else if (File.Exists(path))
            {
                Process.Start(new ProcessStartInfo("explorer.exe", $"/select,\"{path}\"") { UseShellExecute = true });
            }
        }
        catch (Exception ex)
        {
            Post(new { type = "toast", kind = "error", message = ex.Message });
        }
    }

    private void OpenUrl(string url)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttps && uri.Scheme != Uri.UriSchemeHttp))
        {
            return;
        }
        try
        {
            Process.Start(new ProcessStartInfo(uri.AbsoluteUri) { UseShellExecute = true });
        }
        catch (Exception ex)
        {
            Post(new { type = "toast", kind = "error", message = ex.Message });
        }
    }

    private void CopyText(string text)
    {
        try
        {
            Clipboard.SetText(text ?? "");
            Post(new { type = "toast", kind = "success", message = "Copied to clipboard." });
        }
        catch (Exception ex)
        {
            Post(new { type = "toast", kind = "error", message = "Could not copy: " + ex.Message });
        }
    }

    private void OnWindowDragOver(object sender, DragEventArgs e)
    {
        e.Effects = e.Data.GetDataPresent(DataFormats.FileDrop)
            ? DragDropEffects.Copy
            : DragDropEffects.None;
        e.Handled = true;
    }

    private void OnWindowDrop(object sender, DragEventArgs e)
    {
        if (!e.Data.GetDataPresent(DataFormats.FileDrop) ||
            e.Data.GetData(DataFormats.FileDrop) is not string[] files)
        {
            return;
        }
        var file = files.FirstOrDefault(f => RomExtensions.Contains(Path.GetExtension(f)));
        if (file is not null)
        {
            _ = SelectRomAsync(file);
        }
    }

    private void OnNavigationStarting(object? sender, CoreWebView2NavigationStartingEventArgs e)
    {
        if (!e.Uri.StartsWith("https://app.local/", StringComparison.OrdinalIgnoreCase) &&
            !e.Uri.Equals("about:blank", StringComparison.OrdinalIgnoreCase))
        {
            e.Cancel = true;
            OpenUrl(e.Uri);
        }
    }

    private void OnNewWindowRequested(object? sender, CoreWebView2NewWindowRequestedEventArgs e)
    {
        e.Handled = true;
        OpenUrl(e.Uri);
    }

    private void OnProcessFailed(object? sender, CoreWebView2ProcessFailedEventArgs e)
    {
        if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited)
        {
            Post(new { type = "toast", kind = "error", message = "The UI process stopped. Please restart XY Lab." });
        }
    }

    private void Post(object payload)
    {
        if (!_webReady || Web.CoreWebView2 is null)
        {
            return;
        }
        var json = JsonSerializer.Serialize(payload);
        Dispatcher.Invoke(() => Web.CoreWebView2.PostWebMessageAsJson(json));
    }

    private void OnClosing(object? sender, System.ComponentModel.CancelEventArgs e)
    {
        _runCts?.Cancel();
        _inspectCts?.Cancel();
    }

    protected override void OnSourceInitialized(EventArgs e)
    {
        base.OnSourceInitialized(e);
        SetDarkTitleBar();
    }

    private void SetDarkTitleBar()
    {
        try
        {
            var hwnd = new System.Windows.Interop.WindowInteropHelper(this).Handle;
            if (hwnd == IntPtr.Zero)
            {
                return;
            }
            int dark = 1;
            DwmSetWindowAttribute(hwnd, 20, ref dark, sizeof(int));
            int caption = 0x00140F0B; // COLORREF for #0B0F14
            DwmSetWindowAttribute(hwnd, 35, ref caption, sizeof(int));
            int text = 0x00FBF7F4; // COLORREF for #F4F7FB
            DwmSetWindowAttribute(hwnd, 36, ref text, sizeof(int));
            int border = 0x00241B16;
            DwmSetWindowAttribute(hwnd, 34, ref border, sizeof(int));
        }
        catch
        {
            // Older Windows versions simply ignore these attributes.
        }
    }

    [DllImport("dwmapi.dll")]
    private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int attrValue, int attrSize);
}

