package app;

import java.lang.reflect.Field;
import java.lang.reflect.Method;

/**
 * Small launcher for UPR-FVX's CLI.
 *
 * UPR-FVX 1.6.3's CLI never calls RomOpener.setExtraMemoryAvailable(true), so a direct
 * "java -jar UPR-FVX.jar cli ..." run refuses every 3DS ROM with EXTRA_MEMORY_NOT_AVAILABLE.
 * The GUI sets that flag from its launcher argument. This wrapper sets the same flag on the
 * CLI's RomOpener before delegating to CliRandomizer.invoke, without modifying the engine jar.
 */
public final class CliLauncher {

    public static void main(String[] args) throws Exception {
        Class<?> cli = Class.forName("com.uprfvx.random.cli.CliRandomizer");

        Field openerField = cli.getDeclaredField("romOpener");
        openerField.setAccessible(true);
        Object opener = openerField.get(null);

        Method setExtraMemory = opener.getClass().getMethod("setExtraMemoryAvailable", boolean.class);
        setExtraMemory.invoke(opener, true);

        Method invoke = cli.getMethod("invoke", String[].class);
        Object result = invoke.invoke(null, (Object) args);
        System.exit(((Integer) result).intValue());
    }
}
