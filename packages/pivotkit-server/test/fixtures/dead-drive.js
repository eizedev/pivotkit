// Loaded before a command (--import): a drive that does not answer. A file system call on a path under
// $DEAD_DRIVE holds one of the process's file threads for good, as a hanging network mount does: it
// opens a named pipe ($DEAD_PIPE) that nobody writes to. Without the pipe the
// drive answers. With $DEAD_READS it went away later: the lookups still answer, and only the reads hang.
import fsp from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";

const { DEAD_DRIVE, DEAD_PIPE, DEAD_LOOKUP_MS, DEAD_READS } = process.env;
const { open } = fsp;
for (const name of DEAD_READS ? ["open", "readFile"] : ["realpath", "stat", "lstat", "open", "readFile", "readdir"]) {
    const real = fsp[name];
    fsp[name] = (path, ...rest) => {
        if (!String(path).startsWith(String(DEAD_DRIVE))) {
            return real(path, ...rest);
        }
        process.stderr.write("dead drive asked\n");
        return open(String(DEAD_PIPE), "r").then((pipe) => pipe.close(), () => undefined).then(() => real(path, ...rest));
    };
}
syncBuiltinESMExports();
// after the calls are replaced: it keeps them as it finds them
const { sourceFileMeans } = await import("../../src/sources/source-files.js");
sourceFileMeans.lookupMs = Number(DEAD_LOOKUP_MS ?? 200);
