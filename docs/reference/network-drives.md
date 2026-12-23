---
title: Files on a network drive
description: What pivotkit-server and pivotkit-mcp do when an NFS or SMB share with source files stops answering, which mount options end the wait, and when to set the number of file threads yourself.
---

# Files on a network drive

This page is for administrators whose source files are on a network drive: an NFS or SMB share that
is mounted as a folder, also as a volume of a container. Object storage such as S3 is meant only
where it is mounted as a folder.

## In an outage { #outage }

1. **Find what is affected.** Look in the log for warnings that a source's file "cannot be looked up", or
   that its "read still hangs". `check-config` names the files that cannot be looked up now.
2. **Bring the share back.** Its sources then recover by themselves. One `info` line answers each
   warning: once the read has ended or, after a failed lookup, with the next request that needs the file.
3. **Restart the server afterwards** if it warned at its start that "no report is deleted": it deletes
   old reports again only after a new start. Restart it too if other sources stay unavailable or
   callers keep getting `429`: a file that [belongs on a local disk](#local) may be on the share.

## When the share stops answering { #hang }

- Its sources answer `FILE_NOT_AVAILABLE` after 5 seconds, then at once. A share that is only slower
  than that is refused too.
- If the share stops while a file is read, that request ends with `TIMEOUT` after `compute.timeMs`
  (30 seconds). The file's sources then answer `FILE_NOT_AVAILABLE` until the read has ended.
- Until that `TIMEOUT`, each such request holds one of the `compute.workers` (2 by default). While all are
  held, other sources can answer `BUSY`. Each file on the share can cause this once in an outage.
- Apart from that, all other sources go on, and the server also starts without the source files.
- If a source's file, a print template, a view or a token file cannot be looked up at the start, the
  server deletes no old reports until its next start: the file could be in `output.dir`. For a source's
  file, 5 seconds without an answer are enough. For the others, the lookup must end with an error:
  while it hangs, [the start waits](#local).

The server does not watch the share. It notices an outage and its end only at the start or at a
request that needs the file. `/readyz` does not check the sources.

### How a process ends { #end }

The commands end beside a read that hangs, with their usual exit code:

- **A server that is stopped** lets running requests finish for up to `http.graceMs`, as always. It ends at
  most 5 seconds after that. A container's [stop time](container.md#health) must not be shorter than both
  together: 30 seconds by default. A failed start ends at most 5 seconds after its error.
- **An MCP server over stdio** finishes the calls that run once its client is gone, so a report over a
  file is still written, unless the client ends the process itself. The load of an HTTP source is
  cancelled. The server ends at most 2 seconds after the last call.

Where Node.js cannot replace the process, it is killed: on Windows its exit code is then 1, and with
Node.js's permission model it ends by SIGKILL (137 in a shell). As process 1 of a container it cannot
kill itself: the container runtime does that after the stop time. To end it sooner, run it with an init
(`docker run --init`).

These still wait for the share:

- an MCP server over stdio with a call that needs one of the [files without a limit](#local)
- a program of your own that runs the [handler](service-exports.md#embed)
- a process on a `hard` NFS mount that no signal ends

### Keep these files on a local disk { #local }

The 5 seconds are for source files only. A start or a request that needs one of these waits until the
share answers or the mount gives up:

| On the share | When it is read | What an outage does |
| --- | --- | --- |
| Named views (`views`, `viewsDir`) | At the start, and when a caller lists sources, describes one or uses a view | The start waits. Each such request holds a thread and one of the caller's running requests. Soon that caller gets `429` for every source, and without sign-in that is everybody |
| Print templates (`template`) | At the start, and for each HTML report | The start waits. Each HTML report holds a thread and one of the caller's running requests, until that caller gets `429` for every source |
| Token files (`auth.tokens[].file`) | At the start, and for each request with a token | The start waits. Nobody signs in with a token |
| Folders in `files.allowDirs` | At the start, and for each request for a file there | The start waits. Each request holds a thread. Enough of them stop every file source |
| `output.dir` | For each report file | Reports wait, and so does the start |

## Let the mount give up { #mount }

The server can stop waiting, but only the mount can end the call. So set the mount to return an error.

| Share | Default | What to set |
| --- | --- | --- |
| NFS ([nfs(5)](https://man7.org/linux/man-pages/man5/nfs.5.html)) | `hard`: retries without end | `soft` or `softerr`: an error after `retrans` retries. `timeo` is the wait for an answer in tenths of a second, 600 (60 seconds) over TCP |
| SMB ([mount.cifs(8)](https://man7.org/linux/man-pages/man8/mount.cifs.8.html)) | `soft`: returns an error | A smaller `echo_interval` (60 seconds by default). The client reconnects after three times that, so a dead server can hold a call for about three minutes |

!!! warning "`soft` on NFS"
    The manual page warns that a `soft` timeout can cause silent data corruption in certain cases. It
    does not say whether that includes read-only mounts. Read it before you change a mount.

## File threads { #threads }

A call to a share that does not answer holds one of the process's file threads until the mount gives
up. One source can hold `compute.workers` + 2 of them: a read in each worker, one for the
[automatic values](mcp.md#auto-values) at the start, and a lookup. `pivotkit-server` and `pivotkit-mcp`
therefore start that many for each file source and 16 more, at most 1,024. With the default of 2 workers
and 10 file sources, that is 56. You need to set nothing, except on Windows with an older Node.js.

- **Your own number:** the environment variable `UV_THREADPOOL_SIZE` wins. `check-config` warns if it
  is not above what the file sources can hold.
- **Windows with Node.js before 24.16, or 25:** the commands cannot set the number there. Set
  `UV_THREADPOOL_SIZE` for the service yourself, above that number. `check-config` warns where it is
  needed and names the number.
- **pivotkit in your own program:** Node.js starts 4 threads there. Set `UV_THREADPOOL_SIZE` in the
  environment that starts the program, above that number. Set in the program's code, it has no effect
  once a file was read or a host name looked up.
