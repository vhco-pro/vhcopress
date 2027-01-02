---
title: Show a folder structure
description: Type a folder structure in Markdown and choose how it looks.
updated: 2027-01-02
nav_order: 30
---
# Show a folder structure

Type the structure as text in a fenced block. Two spaces after a name start its comment.

## Explorer

This is the standard look. Folders open and close, and the button copies the text as it was typed.

```text
example-server/
├── cmd/
│   └── server/
│       └── main.go                     starts the server
├── internal/
│   ├── config/                         reads the settings
│   └── store/
│       ├── store.go
│       └── store_with_a_deliberately_long_name_for_narrow_screens_test.go
├── server.yaml                         the port and the store
├── go.mod
└── README.md
```

## Quiet

Write `tree quiet` after the opening backticks for a structure without a frame.

```tree quiet
example-server/
├── cmd/
│   └── server/
│       └── main.go                     starts the server
├── internal/
│   ├── config/                         reads the settings
│   └── store/
│       ├── store.go
│       └── store_with_a_deliberately_long_name_for_narrow_screens_test.go
├── server.yaml                         the port and the store
├── go.mod
└── README.md
```

## Lists that stay as they are

Addresses are not folders, so this block keeps its plain form.

```text
/api/v2/
├── organizations/
└── runs/
```
