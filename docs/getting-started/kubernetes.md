---
title: Kubernetes
description: Run pivotkit-server with the REST service and the MCP server on Kubernetes. A complete manifest with configuration, state volume, Service, Ingress, NetworkPolicy and sign-in.
---

# Kubernetes

This page runs the [container image](../reference/container.md) on Kubernetes. One Deployment
serves the [REST service](../reference/rest.md) at `/api/v1` and the [MCP server](../reference/mcp.md)
at `/mcp` on port 3333, from one configuration file. The example manifest
[docker/kubernetes.example.yaml](https://github.com/eizedev/pivotkit/blob/pivotkit-server@0.17.0/docker/kubernetes.example.yaml)
defines the resources for this setup.

To [bring data files into `/data`](kubernetes-data.md#data){ #data }, the example uses a
[CronJob on a ReadWriteMany volume](kubernetes-data.md#cronjob){ #cronjob }. For a cluster without
shared storage, see [a sidecar with an `emptyDir`](kubernetes-data.md#sidecar){ #sidecar }.

## Set it up { #setup }

1. Download the manifest:

    ```bash
    curl -fsSLO https://raw.githubusercontent.com/eizedev/pivotkit/pivotkit-server@0.17.0/docker/kubernetes.example.yaml
    ```

2. Edit your copy. Always set these:

    - `<version>`: a release of pivotkit-server, or the image's digest. See
      [which tag](upgrading.md#update-image).
    - `reports.example.com`: your host name.
    - The CronJob's `SOURCE_URL`, and the addresses of its host in the NetworkPolicy
      `pivotkit-fetch-data`.
    - The namespace of your ingress controller in the NetworkPolicy `pivotkit`.

    Set these where needed:

    - The Ingress's `ingressClassName`, when the cluster has no default class.
    - The certificate's Secret `pivotkit-tls`. You make it by hand or with a tool such as
      cert-manager.
    - The `storageClassName` of `pivotkit-data`, when the default class offers no ReadWriteMany.

3. Apply the manifest, fetch the data once, and read the token the server made at its first start:

    ```bash
    kubectl apply -f kubernetes.example.yaml
    kubectl -n pivotkit create job --from=cronjob/pivotkit-fetch-data pivotkit-fetch-data-first
    kubectl -n pivotkit rollout status deployment/pivotkit
    TOKEN=$(kubectl -n pivotkit exec deploy/pivotkit -- pivotkit-server token show admin)
    ```

    The server makes the token `admin` and the key of the [download links](../reference/delivery.md)
    on the volume `pivotkit-state`, so both survive a restart. See
    [made at the first start](../reference/tokens.md#first-start). The pod's log names the same
    `kubectl exec` command, but never the token. For tokens of your own as Secrets, see
    [managed secrets](#managed-secrets).

## Check it { #check }

Check it from your machine through a port forward. The port forward sends `Host: localhost:3333`,
and the server answers that host:

```bash
kubectl -n pivotkit port-forward svc/pivotkit 3333:3333 &
curl -s http://localhost:3333/readyz
curl -s -H "Authorization: Bearer $TOKEN" http://localhost:3333/api/v1/sources
kill %1   # ends the port forward
```

`/readyz` answers `{"ok":true,...}`, and `/api/v1/sources` lists `sales`. A call to the source
answers 404 `FILE_NOT_AVAILABLE` until the job has written the file. The job's log shows its
progress: `kubectl -n pivotkit logs job/pivotkit-fetch-data-first`. Then check the same through the
Ingress:

```bash
curl -s -H "Authorization: Bearer $TOKEN" https://reports.example.com/api/v1/sources
```

Give the token to its users the way you hand out secrets.

## Configuration and token { #config }

The configuration is a ConfigMap mounted at `/config`, where the image reads
`/config/pivotkit.json`. Its keys are those of [the REST service](../reference/rest-settings.md#settings) and
[the MCP server](../reference/mcp.md#configuration):

```yaml
--8<-- "kubernetes.example.yaml:config"
```

- `http.publicUrl` is the origin clients use, without a path. The server answers that host name,
  the localhost names and the names in `http.allowHosts`. Any other `Host`, such as the pod's IP address, gets
  403. Clients inside the cluster use the public address too, through the ingress controller. For
  the other way, see [clients inside the cluster](#in-cluster).
- `http.trustProxy` makes the server read the client's address from the last entry of
  `X-Forwarded-For`. The ingress controller writes that header. The address appears as `address` in
  the log. The log is JSON lines for the cluster's log agent. See
  [operations and logs](../reference/operations.md#kubernetes). With `http.trustProxy`, only the
  controller may reach the pod, through the [NetworkPolicy](#networkpolicy) below. If other clients
  can reach the pod, a client could name any address.
- The configuration names no token. At its first start the server makes `admin` in
  `/var/lib/pivotkit/secrets/`, and the key of the download links beside it. To set a new value:
  `kubectl -n pivotkit exec deploy/pivotkit -- pivotkit-server token new --file /var/lib/pivotkit/secrets/admin.token --force`.
  The server reads the file on every request, so the old token gets 401 at once, without a restart.
- `output.dir` is `/var/lib/pivotkit/out`, on the same volume.
- With [OAuth](../reference/sign-in.md#authentik) instead of tokens, add `auth` as shown there. The server then makes no token.
- The server does not read a changed ConfigMap again. Restart the Deployment:
  `kubectl -n pivotkit rollout restart deployment/pivotkit`.

The state has a volume of its own:

```yaml
--8<-- "kubernetes.example.yaml:state-volume"
```

### Managed secrets { #managed-secrets }

You can hand out tokens of your own: several, with scopes or profiles. Keep them in a Secret and name
them in `auth.tokens`. The server then makes no `admin`. The image makes the values, so you need no
tool on your machine:

```bash
kubectl -n pivotkit exec deploy/pivotkit -- pivotkit-server token new \
  | kubectl -n pivotkit create secret generic pivotkit-tokens --from-file=reports=/dev/stdin
```

Mount the Secret as a directory: `/run/secrets/pivotkit`, with `defaultMode: 0440`, readable through
`fsGroup`. Add `"auth": { "mode": "token", "tokens": [ { "name": "reports", "file": "/run/secrets/pivotkit/reports" } ] }`
to the ConfigMap. After a restart, `kubectl -n pivotkit exec deploy/pivotkit -- pivotkit-server token show reports`
prints the token for its users.

The server reads a token file on every request. To rotate a token, run
`kubectl create secret ... --dry-run=client -o yaml | kubectl apply -f -` with a new token. The
kubelet updates the file after a short delay, its sync period and cache. The new token then works
without a restart. That holds only without `subPath`: a file mounted with `subPath` never changes.

A token has at least 32 characters. Keep it out of the manifest and out of environment variables,
since `kubectl describe` shows those.

## The Deployment { #deployment }

```yaml
--8<-- "kubernetes.example.yaml:deployment"
```

What each setting is for:

| Setting | Why |
| --- | --- |
| `replicas: 1`, `strategy: Recreate` | One server process per state volume (`pivotkit-state`, ReadWriteOnce). One process keeps the count of the reports' files and cleans them up ([output directory](../reference/sign-in.md#auth)). A rolling update would run two pods on the volume for a while. |
| `enableServiceLinks: false` | With service links on, Kubernetes sets `PIVOTKIT_PORT=tcp://<address>:3333` in every pod of the namespace for the Service named `pivotkit`. The server then stops with `PIVOTKIT_PORT is "tcp://...", which Kubernetes sets for a Service named pivotkit`. The example also sets `PIVOTKIT_PORT` to 3333. |
| `automountServiceAccountToken: false` | pivotkit calls no Kubernetes API. |
| User and group 10001, `fsGroup: 10001` | 10001 is the image's user. `fsGroup` makes the volumes readable and `/var/lib/pivotkit` writable for it. It also makes a Secret's files with mode 0440 readable, see [managed secrets](#managed-secrets). `fsGroupChangePolicy: OnRootMismatch` changes the owner of a volume's files only when its top directory does not match yet. So a start does not walk a large volume every time. |
| The namespace's label `pod-security.kubernetes.io/enforce: restricted` | Kubernetes refuses any pod in the namespace that does not meet the restricted Pod Security Standard: non-root, no privilege escalation, no capabilities, a seccomp profile. Every pod of the example meets it. |
| `readOnlyRootFilesystem`, no capabilities, `RuntimeDefault` seccomp | The same as `--read-only --cap-drop ALL` in [Run it](../reference/container.md#run). `/tmp` is an `emptyDir`. |
| Probes with `Host: localhost` | A probe sends the pod's IP address as `Host`, which the server refuses. `/healthz` answers while the process runs, for liveness and startup. `/readyz` answers 200 only when the server can take work: an OAuth issuer is loaded ([each on its own](../reference/sign-in.md#issuers)), the workers are up and the output directory is writable ([Health](../reference/container.md#health)). |
| `terminationGracePeriodSeconds: 30` | After SIGTERM the server takes no new connection. It lets running reports finish for up to 25 seconds (`http.graceMs`), and needs a few seconds more [beside a file read that hangs](../reference/network-drives.md#end). Do not set less. |

A source whose file is missing does not stop the server or `/readyz`. A call to that source answers
404 `FILE_NOT_AVAILABLE` until the file is there. `pivotkit-server check-config` reports such a file
as a `PROBLEM` the server starts with, and exits with 1. Run it with the flags of the container's
`serve`: `--host 0.0.0.0`, and `--enable` where you set it. Otherwise it checks another surface.

### More than one replica { #replicas }

- Each process counts the limits on callers in its own memory: `rest.rateLimit`, `mcp.rateLimit` and
  the refused tokens per address. With more than one replica, each counts on its own.
- The MCP endpoint keeps no sessions, so any replica can answer any request.
- Replicas need one state volume they all share (ReadWriteMany). Replicas that start together end
  with one token, one link key and one browser key. A [download link](../reference/delivery.md) and
  a live report's browser token then work on every replica.
- pivotkit does not support a volume per pod, such as a StatefulSet's volume claim template, with
  the token made at the first start. Each pod would make its own. Give such replicas tokens and keys
  of your own instead: [managed secrets](#managed-secrets), and a key file of its own each for
  `output.downloads.key` (`{ "file": "/run/secrets/download-key" }`) and
  [`rest.browser.key`](../reference/records.md#records-browser-settings). The server reads each key
  file again within a second of a change.

## Memory and workers { #sizing }

The example gives the pod a memory limit of 2560Mi for the two default workers. It requests half a
CPU and sets no CPU limit. [Memory and workers](../reference/operations.md#sizing) says how to size
the limit for your workers and your data. With a limit below that size, a report that would fail
alone becomes an OOM kill of the whole pod.

## Service and Ingress { #service }

```yaml
--8<-- "kubernetes.example.yaml:service"
```

```yaml
--8<-- "kubernetes.example.yaml:ingress"
```

The Ingress sends everything on the host to the Service. The one process serves all of it: `/mcp`,
`/api/v1`, `/openapi.json`, the `/.well-known/` addresses of [OAuth](../reference/mcp-http.md#oauth),
`/downloads/` and, where it is on, `/docs/`.

These answer without a token:

- the quick-start page at `/`. `http.page: false` turns it off. `http.page.url` sends it to
  your own page ([your own name and links](../reference/branding.md#page)).
- `/icon.png` with `branding.icon` set, and the [documentation](../reference/container.md#docs) under `/docs/` where it is on
- `/healthz` and `/readyz`
- the [download links](../reference/delivery.md) under `/downloads/`. The link is the credential.
- the [viewer page](../reference/records.md#records-viewer) under `/live/`, where it is on. It signs
  the person in itself.

Everything else needs a token.

The Ingress needs an ingress controller in the cluster. Where the cluster has no default class, it
also needs `ingressClassName`. `pivotkit-tls` is the certificate's Secret. You make it by hand or
with a tool such as cert-manager.

The controller must pass the request's `Host` on unchanged and write `X-Forwarded-For`. Its time
limit for an answer must be longer than `compute.queueMs` + `compute.timeMs`, which is 40 seconds
with the defaults; the rows route adds its [`waitMs` and `loadMs`](../reference/records.md#records-limits). Check your controller's default.

To publish less, give the Ingress the paths `/mcp`, `/api/v1` and `/downloads` instead of `/`. With
OAuth, add the prefix `/.well-known/oauth-protected-resource`. Add `/live` for the viewer page and `/docs` for the documentation.

The ingress controller may sit behind a LoadBalancer Service. Then the client's address reaches it
only with `externalTrafficPolicy: Local`, or with the PROXY protocol, depending on the controller.
Otherwise `X-Forwarded-For` holds a node's address, and the server's per-address limits count the
node.

## NetworkPolicy { #networkpolicy }

```yaml
--8<-- "kubernetes.example.yaml:networkpolicy"
```

The three policies:

- `default-deny` stops all traffic of every pod in the namespace that the other policies do not
  allow.
- `pivotkit` lets the ingress controller in and name lookups out.
- `pivotkit-fetch-data` lets the job's pods look up names and reach the data's host on port 443. Put
  the addresses its host name resolves to there, since a policy cannot name a host.

Policies take effect only with a network plugin that enforces NetworkPolicy.

The namespace selector uses the label `kubernetes.io/metadata.name`, which Kubernetes sets on every
namespace. Put the name of your ingress controller's namespace there. `ingress-controller` is a
placeholder.

A controller that runs with `hostNetwork` arrives from the nodes' addresses instead of its pods'
addresses. Then allow the nodes' address range there as an `ipBlock`. Check how your cluster's
controller runs.

The kubelet's probes come from the node. Most network plugins let them through, whatever the policy
says. If the pod never gets ready with the policy applied, check your plugin.

### Clients inside the cluster { #in-cluster }

With the policy as it is, programs in the cluster call the public address through the ingress
controller. To let them call the Service directly (`http://pivotkit.pivotkit.svc:3333`):

1. Allow their namespace in the policy's `ingress`.
2. Add the names they call to `http.allowHosts`: `pivotkit`, `pivotkit.pivotkit.svc` and
   `pivotkit.pivotkit.svc.cluster.local`.
3. Turn `http.trustProxy` off.

A direct caller can write any `X-Forwarded-For`. With `trustProxy`, the server would believe it,
and its limits per address count by that header. With `trustProxy` off, every request through the
controller counts with the controller's address.

### Egress { #egress }

With static tokens the server opens no connection of its own. The policy allows name lookups and
nothing else. Name lookups go to the cluster DNS, which is `k8s-app: kube-dns` in `kube-system` on
most clusters.

Clusters whose DNS is elsewhere need another rule for it. For example, NodeLocal DNSCache answers on
an address of the node, and OpenShift runs its DNS in the namespace `openshift-dns`.

Other features need more egress:

- OAuth needs the issuer too. See [below](#oauth-egress).
- An [HTTP source](../reference/sources.md#http) needs the addresses of its backend on port 443, as
  the issuer does.
- It also needs the addresses of its token endpoint when it signs in with client credentials or a token exchange. See
  [backend sign-in](../reference/http-auth.md#http-auth).

Cluster addresses are private ones, so something inside the cluster needs a setting:

- A backend needs `intranet: true` on it.
- A token endpoint needs `intranet: true` in its sign-in's settings.
- An issuer needs `auth.intranet: true`. See [below](#oauth-egress).

### An internal certificate authority { #internal-ca }

A backend, a token endpoint or an issuer may have a certificate from an internal certificate
authority. The server then needs that authority's certificate in `NODE_EXTRA_CA_CERTS`. That is a
file of PEM certificates, which the server reads when it starts
([the network](../reference/sources.md#http-network), [OAuth 2.1](../reference/mcp-http.md#oauth)).

1. Put the file into a ConfigMap. A certificate is public, so a ConfigMap is enough. A Secret
   works the same way, with `secret` instead of `configMap` in the volume.

    ```bash
    kubectl -n pivotkit create configmap pivotkit-ca --from-file=ca.pem=./internal-ca.pem
    ```

2. In the Deployment, remove the comment marks of three parts:
    - the variable `NODE_EXTRA_CA_CERTS`
    - the mount `ca`
    - the volume `ca`, which names the ConfigMap `pivotkit-ca`
3. Apply the manifest. After a later change of the ConfigMap, restart the Deployment.

## Sign-in { #oauth }

With OAuth, the server takes the access tokens of your identity provider instead of static tokens.
[Authentik step by step](../reference/sign-in.md#authentik) sets up a provider and the server's
`auth` settings. In a cluster, the server also needs to reach the issuer.

### Egress to the issuer { #oauth-egress }

The server loads the issuer's metadata and keys over HTTPS. Until then, `/readyz` answers 503. A
NetworkPolicy cannot name a host, so allow the addresses that `auth.example.com` resolves to from
inside the cluster, on port 443. With [several issuers](../reference/sign-in.md#issuers), allow
each one: `/readyz` waits for one only, so a missing rule leaves that issuer's tokens at 503
unnoticed. Add the rule to the policy's `egress`:

```yaml
    - to:
        - ipBlock:
            cidr: 192.0.2.10/32
      ports:
        - port: 443
          protocol: TCP
```

Authentik may run in the same cluster, with its host name resolving to the ingress controller. Then
allow the controller's namespace instead of an `ipBlock`.

An issuer whose name resolves to a cluster address or another private address also needs
`"intranet": true` in `auth`. Without it, the server refuses loopback and private addresses for the
issuer, and `check-config` names the setting. The same setting covers the token endpoint of the
[download sign-in](../reference/delivery.md#sign-in).

## Update { #update }

To update, write the new tag or digest into the Deployment and apply it again. See
[Kubernetes in Update an installation](upgrading.md#update-image). With `strategy: Recreate`, the old
pod stops before the new one starts.

## The whole manifest { #manifest }

[docker/kubernetes.example.yaml](https://github.com/eizedev/pivotkit/blob/pivotkit-server@0.17.0/docker/kubernetes.example.yaml)
holds, in this order:

- the Namespace
- the ConfigMap
- the two volume claims
- the Deployment
- the Service
- the Ingress
- the three NetworkPolicies
- the CronJob

To check your changed copy against the Kubernetes API schemas without a cluster, use
[kubeconform](https://github.com/yannh/kubeconform): `kubeconform -strict -summary kubernetes.example.yaml`.
With a cluster, use `kubectl apply --dry-run=server`.
