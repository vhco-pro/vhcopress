---
title: Get started
description: Run the example server, follow a request through it, and adapt the sample configuration.
updated: 2026-12-17
nav_order: 10
---
# Get started

> [!TIP]
> Every block on this page comes from plain Markdown.

## Install

```bash
npm install example-server
```

::: code-group
```bash [Shell: example/docs/guides/sample/run.sh]
example-server --port 8080
```
```yaml [YAML: example/docs/guides/sample/server.yaml]
port: 8080
```
:::

## How a request travels

```mermaid
flowchart LR
  browser([Browser]) -->|HTTP request| server[Example server]
  server -->|Read settings| config[Configuration]
  server -->|Read or write| store[(Local store)]
  server -.->|Request log| log[Console]
```

The server reads its settings at startup and logs each request to the console.

## A whole example

::: code-explorer ./sample default="server.yaml"
:::

## Where to go next

::: cards
- [Configure the server](./configure.md#choose-a-port): Choose a port and a store.
- [Set up an agent](./agent-setup.md): Let an assistant read these pages.
:::
