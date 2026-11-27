package app;

import com.uprfvx.random.Settings;
import com.uprfvx.romio.gamedata.BattleStyle;
import com.uprfvx.romio.gamedata.ExpCurve;
import com.uprfvx.romio.gamedata.GenRestrictions;
import com.uprfvx.romio.gamedata.Type;
import com.uprfvx.romio.romhandlers.RomHandler;
import com.uprfvx.romio.romio.RomOpener;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Tiny command line bridge between the desktop UI and UPR-FVX's Settings class.
 *
 * This exists so that the app never has to re-implement UPR's settings serialization
 * format. That format is versioned and contains packed bitfields; letting the engine
 * itself serialize the settings is considerably safer.
 */
public final class UprBridge {

    public static void main(String[] args) throws Exception {
        if (args.length == 0) {
            usage();
            return;
        }
        switch (args[0]) {
            case "settings":
                require(args, 2);
                System.out.println(loadAndApply(args[1]).toString());
                break;
            case "write":
                require(args, 3);
                Settings writeSettings = loadAndApply(args[1]);
                try (FileOutputStream out = new FileOutputStream(args[2])) {
                    writeSettings.writeToFileFormat(out);
                }
                System.out.println(writeSettings);
                break;
            case "dump":
                require(args, 2);
                dumpSettings(args[1]);
                break;
            case "inspect":
                require(args, 2);
                inspectRom(args[1]);
                break;
            case "schema":
                printSchema();
                break;
            default:
                usage();
        }
    }

    private static void usage() {
        System.err.println("Usage: UprBridge settings <values> | write <values> <out.rnqs> | dump <in.rnqs> | inspect <rom> | schema");
    }

    private static void require(String[] args, int count) {
        if (args.length < count) {
            usage();
            throw new IllegalArgumentException("Missing arguments");
        }
    }

    private static Settings loadAndApply(String valuesFile) throws Exception {
        Settings settings = new Settings();
        // romName is included in the settings string and must never be null.
        setField(settings, "romName", "Pokemon X/Y");
        // UPR's serializer requires a selected EXP curve even when standardisation is off.
        settings.setSelectedEXPCurve(ExpCurve.MEDIUM_FAST);

        List<String> lines = new ArrayList<>();
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                new FileInputStream(valuesFile), StandardCharsets.UTF_8))) {
            String line;
            boolean first = true;
            while ((line = reader.readLine()) != null) {
                if (first) {
                    first = false;
                    if (!line.isEmpty() && line.charAt(0) == '\uFEFF') {
                        line = line.substring(1);
                    }
                }
                if (!line.isEmpty() && !line.startsWith("#")) {
                    lines.add(line);
                }
            }
        }

        for (String line : lines) {
            int split = line.indexOf('=');
            if (split <= 0) {
                continue;
            }
            String key = line.substring(0, split);
            String value = line.substring(split + 1);
            try {
                apply(settings, key, value);
            } catch (Exception e) {
                throw new IllegalArgumentException("Could not apply setting '" + key + "': " + e.getMessage(), e);
            }
        }
        return settings;
    }

    private static void apply(Settings settings, String key, String value) throws Exception {
        Field field = Settings.class.getDeclaredField(key);
        field.setAccessible(true);
        Class<?> type = field.getType();

        if (type == boolean.class) {
            field.setBoolean(settings, parseBoolean(value));
        } else if (type == int.class) {
            field.setInt(settings, Integer.parseInt(value.trim()));
        } else if (type == String.class) {
            field.set(settings, value);
        } else if (type.isEnum()) {
            field.set(settings, enumValue(type, value));
        } else if (type == int[].class) {
            field.set(settings, parseIntArray(value));
        } else if (type == GenRestrictions.class) {
            field.set(settings, parseRestrictions(value));
        } else if (type == BattleStyle.class) {
            field.set(settings, parseBattleStyle(value));
        } else {
            throw new IllegalArgumentException("Unsupported field type " + type.getName());
        }
    }

    @SuppressWarnings({"unchecked", "rawtypes"})
    private static Object enumValue(Class<?> type, String value) {
        String trimmed = value.trim();
        if (trimmed.isEmpty() && type == Type.class) {
            return null;
        }
        return Enum.valueOf((Class<? extends Enum>) type, trimmed);
    }

    private static boolean parseBoolean(String value) {
        String v = value.trim();
        return v.equalsIgnoreCase("true") || v.equals("1") || v.equalsIgnoreCase("yes");
    }

    private static int[] parseIntArray(String value) {
        if (value.trim().isEmpty()) {
            return new int[0];
        }
        String[] parts = value.split(",");
        int[] result = new int[parts.length];
        for (int i = 0; i < parts.length; i++) {
            result[i] = Integer.parseInt(parts[i].trim());
        }
        return result;
    }

    private static GenRestrictions parseRestrictions(String value) {
        int gensMask = 0;
        boolean relatives = false;
        for (String part : value.split(";")) {
            int split = part.indexOf('=');
            if (split < 0) {
                continue;
            }
            String k = part.substring(0, split);
            String v = part.substring(split + 1);
            if (k.equals("relatives")) {
                relatives = parseBoolean(v);
            } else if (k.equals("gens")) {
                for (String gen : v.split(",")) {
                    if (!gen.trim().isEmpty()) {
                        gensMask |= 1 << Integer.parseInt(gen.trim());
                    }
                }
            }
        }
        int state = (relatives ? 1 : 0) | gensMask;
        return new GenRestrictions(state);
    }

    private static BattleStyle parseBattleStyle(String value) {
        BattleStyle.Modification mod = BattleStyle.Modification.UNCHANGED;
        BattleStyle.Style style = BattleStyle.Style.SINGLE_BATTLE;
        for (String part : value.split(";")) {
            int split = part.indexOf('=');
            if (split < 0) {
                continue;
            }
            String k = part.substring(0, split);
            String v = part.substring(split + 1).trim();
            if (k.equals("mod") && !v.isEmpty()) {
                mod = BattleStyle.Modification.valueOf(v);
            } else if (k.equals("style") && !v.isEmpty()) {
                style = BattleStyle.Style.valueOf(v);
            }
        }
        return new BattleStyle(mod, style);
    }

    private static void dumpSettings(String inputFile) throws Exception {
        Settings settings;
        try (FileInputStream in = new FileInputStream(inputFile)) {
            settings = Settings.readFromFileFormat(in);
        }

        for (Field field : Settings.class.getDeclaredFields()) {
            if (java.lang.reflect.Modifier.isStatic(field.getModifiers()) || field.isSynthetic()) {
                continue;
            }
            String name = field.getName();
            if (name.equals("updatedFromOldVersion") || name.equals("changedStarter")
                    || name.equals("removedCodeTweaks") || name.equals("trainersEnforceDistribution")
                    || name.equals("trainersEnforceMainPlaythrough")) {
                continue;
            }
            field.setAccessible(true);
            Object value = field.get(settings);
            System.out.println(name + "=" + dumpValue(value));
        }
    }

    private static String dumpValue(Object value) {
        if (value == null) {
            return "";
        }
        if (value instanceof GenRestrictions) {
            GenRestrictions restrictions = (GenRestrictions) value;
            StringBuilder gens = new StringBuilder();
            for (int gen = 1; gen <= GenRestrictions.MAX_GENERATION; gen++) {
                if (restrictions.isGenAllowed(gen)) {
                    if (gens.length() > 0) {
                        gens.append(',');
                    }
                    gens.append(gen);
                }
            }
            return "relatives=" + (restrictions.isAllowEvolutionaryRelatives() ? "1" : "0")
                    + ";gens=" + gens;
        }
        if (value instanceof BattleStyle) {
            BattleStyle style = (BattleStyle) value;
            return "mod=" + style.getModification().name() + ";style=" + style.getStyle().name();
        }
        if (value instanceof int[]) {
            int[] arr = (int[]) value;
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < arr.length; i++) {
                if (i > 0) {
                    sb.append(',');
                }
                sb.append(arr[i]);
            }
            return sb.toString();
        }
        if (value instanceof Enum<?>) {
            return ((Enum<?>) value).name();
        }
        return String.valueOf(value);
    }

    private static void inspectRom(String romPath) throws Exception {
        RomOpener opener = new RomOpener();
        RomOpener.Results results = opener.openRomFile(new File(romPath));
        if (!results.wasOpeningSuccessful()) {
            System.out.println("ok=0");
            System.out.println("error=" + results.getFailType());
            return;
        }
        RomHandler handler = results.getRomHandler();
        System.out.println("ok=1");
        System.out.println("name=" + handler.getROMName());
        System.out.println("code=" + handler.getROMCode());
        System.out.println("generation=" + handler.generationOfPokemon());
        System.out.println("extension=" + handler.getDefaultExtension());
        System.out.println("valid=" + handler.isRomValid(null));
    }

    private static void printSchema() {
        for (Field field : Settings.class.getDeclaredFields()) {
            if (java.lang.reflect.Modifier.isStatic(field.getModifiers()) || field.isSynthetic()) {
                continue;
            }
            String name = field.getName();
            if (name.equals("updatedFromOldVersion") || name.equals("changedStarter")
                    || name.equals("removedCodeTweaks") || name.equals("trainersEnforceDistribution")
                    || name.equals("trainersEnforceMainPlaythrough")) {
                continue;
            }
            field.setAccessible(true);
            Class<?> type = field.getType();
            StringBuilder options = new StringBuilder();
            if (type.isEnum()) {
                for (Object constant : type.getEnumConstants()) {
                    if (options.length() > 0) {
                        options.append(',');
                    }
                    options.append(constant.toString());
                }
            }
            Object defaultValue = null;
            try {
                defaultValue = field.get(new Settings());
            } catch (Exception ignored) {
                // constructor side effects are not expected, but a null default is fine for the schema
            }
            System.out.println(name + "\t" + type.getSimpleName() + "\t"
                    + dumpValue(defaultValue) + "\t" + options);
        }
    }

    private static void setField(Settings settings, String key, String value) throws Exception {
        Field field = Settings.class.getDeclaredField(key);
        field.setAccessible(true);
        field.set(settings, value);
    }
}
