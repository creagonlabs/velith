# 05. Concurrency

Status: **planned (phase 2 and later)**. The v0.1 core is single-threaded.
This file records the design so that later work fits together.

## Goals

- Async code reads like sync code.
- Parallel code uses all CPU cores without data races.
- No shared mutable state unless the program asks for it in the type.
- Cancellation and errors do not leak tasks.

## The data-race rule

> Two tasks can never access the same memory at the same time if at least
> one of them writes, unless the type of that memory is explicitly safe for
> sharing (`shared`, `atomic`, `mutex`, `channel`).

The compiler enforces this rule. A value that is not safe to share cannot be
sent to another task. This is checked at compile time, so a data race is a
build error, not a run-time bug.

## Async and await (planned, phase 2)

```vel
async fn fetch_user(id: Int) -> Result<User, Error> {
    let response = await http.get("/users/{id}")
    return parse_user(response.body)
}

async fn main() {
    let user = await fetch_user(42)
    print(user.name)
}
```

- `async fn` returns a `Task<T>` when called. The body does not run until the
  task is awaited or spawned.
- `await expr` suspends the current task until the inner task finishes, then
  gives its value. Other tasks keep running on the same thread.
- An `async fn` can only be awaited inside another `async fn` or a task.
- The runtime is a work-stealing scheduler with one loop per CPU core. It is
  written in Velith and uses an event loop for I/O (epoll on Linux, IOCP on
  Windows, kqueue on macOS).

## Structured concurrency (planned, phase 2)

Tasks live inside a scope. A scope does not end until all its tasks end.

```vel
fn main() {
    let total = task_group {
        let a = spawn compute(1)
        let b = spawn compute(2)
        await a + await b
    }
    print(total)
}
```

Rules:

- If a task in a group fails with an error, the other tasks in the group are
  cancelled.
- If the parent task is cancelled, all child tasks are cancelled.
- A task cannot outlive its scope. This prevents leaked tasks and
  "fire-and-forget" bugs.
- `spawn` starts a task on the scheduler. `spawn_blocking` starts a task on a
  blocking thread pool for file and CPU work.

## Parallelism with OS threads (planned, phase 2)

- CPU-bound work uses a thread pool sized to the number of cores.
- `parallel for` runs the rounds of a loop on the pool and joins them before
  the loop ends:

```vel
parallel for i in 0..n {
    out[i] = heavy(i)
}
```

- The compiler checks that the loop body does not write to a value that is
  shared between rounds without synchronization.
- Parallel loops are the main tool for heavy maths and data processing.

## Channels (planned, phase 2)

```vel
let (tx, rx) = channel<Int>(capacity: 16)
spawn producer(tx)
let value = await rx.recv()
```

- `channel<T>` is a typed queue. `send` and `recv` are async.
- A channel can be shared between tasks. The value inside is moved or copied,
  never aliased mutably.
- Closing a channel makes `recv` return `None` after the remaining values are
  read.

## Shared state (planned, phase 2)

When tasks must share mutable state, the type says so:

| Type | Use |
| --- | --- |
| `atomic<T>` | lock-free integers and booleans; `load`, `store`, `fetch_add`, `compare_exchange` |
| `mutex<T>` | one task at a time; `lock()` returns a guard; the lock is released when the guard goes out of scope |
| `rwlock<T>` | many readers or one writer |
| `shared<T>` | reference-counted, thread-safe handle to an immutable or synchronized value |

A plain `var` can never be captured by a task that runs on another thread.

## GPU and distributed work (planned, phase 5)

- GPU kernels are written in Velith and compiled to CUDA, Metal or ROCm.
  Data is copied to the device explicitly or through a managed buffer type.
- Distributed training uses the same `spawn` and `channel` model across
  machines, with a transport layer (TCP, shared memory, or NCCL where
  available).
- No GPU is present on the build machine, so GPU paths are UNVERIFIED until
  tested on real hardware.

## v0.1 status

The v0.1 core has no tasks, threads, channels or `async`. A v0.1 program runs
on one thread from `main` to the end. The keywords `async`, `await`, `spawn`
and `task_group` are not reserved yet; they will be added when the design is
implemented.
