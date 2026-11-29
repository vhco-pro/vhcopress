---
title: Get started
description: Install and run the server.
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
```bash [Shell]
example-server --port 8080
```
```yaml [YAML]
port: 8080
```
:::

## How a request travels

```mermaid
flowchart LR
  browser[Browser] --> server[Server] --> store[(Store)]
```

## A whole example

::: code-explorer ./sample default="server.yaml"
:::

Next, [configure the server](./configure.md#choose-a-port).
