using System.Threading;
using System.Windows;

namespace PokeXYRandomizer;

/// <summary>
/// Interaction logic for App.xaml
/// </summary>
public partial class App : Application
{
    private static Mutex? _singleInstance;

    protected override void OnStartup(StartupEventArgs e)
    {
        _singleInstance = new Mutex(true, "XYLab.Kalos.SingleInstance", out var created);
        if (!created)
        {
            MessageBox.Show(
                "XY Lab is already running. Close the other window first.",
                "XY Lab", MessageBoxButton.OK, MessageBoxImage.Information);
            Shutdown();
            return;
        }
        base.OnStartup(e);
    }

    protected override void OnExit(ExitEventArgs e)
    {
        try
        {
            _singleInstance?.ReleaseMutex();
        }
        catch
        {
            // The mutex may not be owned if startup was blocked.
        }
        _singleInstance?.Dispose();
        base.OnExit(e);
    }
}

