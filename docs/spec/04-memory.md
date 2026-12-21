# 04. Memory model

Status: the v0.1 core has no user-visible heap allocation. Strings live in
static memory. The rest of this file is the design for later phases and is
marked planned.

## Principles

1. **Safe by default.** Safe Velith code cannot read freed memory, read past
   the end of a buffer, or use a null pointer.
2. **No pauses.** Memory is freed as soon as it is no longer used. There is
   no stop-the-world garbage collector.
3. **Explicit when it matters.** Low-level control (raw pointers, manual
   allocation) lives in `unsafe` blocks and in the C ABI layer.
4. **Predictable cost.** Copying and freeing are visible in the type and in
   the generated code.

## Values in v0.1

| Type | Representation | Copy or move |
| --- | --- | --- |
| `Int` | 64-bit signed integer in a register or on the stack | copy |
| `Float` | 64-bit IEEE value | copy |
| `Bool` | 1 byte | copy |
| `Unit` | no storage | copy |
| `String` | pointer to static, immutable UTF-8 bytes plus length | copy of the reference; the bytes never change |

- Primitive values have value semantics. Assignment copies the value.
- A `String` is immutable. Two variables can refer to the same string. No
  code can change it, so sharing is safe.
- v0.1 has no `null`. A function that may have no result will return
  `Option<T>` (planned, phase 2).
- v0.1 has no user heap allocation. There is nothing to free.

## Planned memory management (phase 2 and later)

Heap values (lists, strings built at run time, structs with heap fields,
closures, tensors) use **automatic reference counting (ARC) with a cycle
collector**:

- Each heap object has a reference count.
- Copying a reference adds one. Dropping a reference subtracts one. When the
  count reaches zero, the object is freed at once. This is deterministic and
  has no pause.
- Reference cycles (for example, two nodes that point to each other) are not
  freed by counting. A small cycle collector runs only when the program
  allocates, and only scans objects that can form cycles. Most programs never
  trigger it.
- Unique ownership is optimized: when the compiler can prove that a value has
  one owner, it moves the value instead of changing the count. This is the
  same idea as move semantics in Rust, but it is automatic.

Why not a tracing garbage collector: a tracing GC needs a stop-the-world
pause or a complex concurrent algorithm. Velith targets apps, games, maths
and AI, where pauses hurt. Reference counting gives short, predictable
pauses.

Why not manual `free`: manual memory management is the main source of
security bugs in C and C++. Velith keeps it out of safe code.

### Ownership and borrowing (planned, phase 2)

Safe code passes values by reference when it only reads them. The compiler
checks that no reference outlives its value and that no mutable reference
aliases another reference. The rules are checked at compile time and add no
run-time cost. The exact syntax is decided in phase 2 and recorded in
DECISIONS.md.

### `unsafe` (planned, phase 2)

An `unsafe` block allows raw pointers, manual allocation and calls to
unchecked functions. The compiler does not check memory safety inside it.
The standard library uses `unsafe` internally and wraps it in safe functions.

## C ABI and FFI memory rules

Velith calls C and C calls Velith through the C ABI (phase 2). The rules:

- `Int` maps to `int64_t`, `Float` to `double`, `Bool` to `bool` (1 byte),
  `Unit` to `void`.
- A `String` passed to C is a pointer to bytes plus a length. Velith strings
  are not null-terminated. A C function that needs a null-terminated string
  gets a copy, or the Velith side uses a C string type.
- Memory allocated by C is freed by C. Memory allocated by Velith is freed
  by Velith. A function that transfers ownership says so in its type.
- A C pointer that can be null is wrapped in `Option<Ptr<T>>`. A raw `Ptr<T>`
  is never null.
- Callbacks from C into Velith must not let a C-held reference outlive the
  Velith value. The FFI layer pins the value for the duration of the call.

## Memory safety guarantees

Safe Velith code guarantees:

- No use-after-free.
- No double free.
- No null pointer dereference.
- No out-of-bounds access on lists, strings and tensors (indexing is
  checked; an unchecked index needs `unsafe`).
- No data races (see [05-concurrency.md](05-concurrency.md)).

These guarantees are UNVERIFIED until the memory manager and its tests exist
in phase 2. The v0.1 core meets them trivially because it has no heap
allocation.
