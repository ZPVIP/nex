Closes #[issue number]

## Description

What this pull request changes and the problem it solves. Keep **one pull request to one problem**, and small
improvements small.

## Screenshots

| Platform | Before | After |
| -------- | ------ | ----- |
| Windows  |        |       |
| macOS    |        |       |

Remove this section for a change nobody sees.

## Protocol

Requests or replies this adds to the session server (`crates/nex-core/src/proto.rs`), appended at the end. A running
`nexd` must be restarted to use them. If none, remove this section.

## How to Test

The tests you ran, and how to see the change by hand.

## Checklist

- [ ] I have read [CONTRIBUTING](../CONTRIBUTING.md) and followed it.
- [ ] The change keeps Rex's interaction and UI design (see [Design follows Rex](../CONTRIBUTING.md#design-follows-rex)).
- [ ] Reviewed the changes, and confirmed AI-generated code (if any) is accurate.
- [ ] `nsh check`, `nsh test` (with `NEX_HOME` and `NEX_NO_DAEMON` set), and `cargo test` in `crates/nex-core` and
      `ext/nex-native` pass.
- [ ] The title says what changed for someone using Nex (release notes are made from pull request titles).
