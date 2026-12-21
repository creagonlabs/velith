# 06. Modules and packages

Status: v0.1 has one file per program and no imports. Everything below
marked planned is scheduled for phase 2.

## Files and modules

- One `.vel` file is one module.
- The module name is the file name without `.vel`: `math.vel` is module
  `math`.
- A folder of modules is a package. A package has a `velith.toml` manifest
  (see [08-package-manager.md](08-package-manager.md)).
- The entry file of an executable package is `src/main.vel`. The entry file
  of a library package is `src/lib.vel`.

Example layout:

```
my_app/
  velith.toml
  src/
    main.vel        // module my_app::main
    math.vel        // module my_app::math
    text/
      format.vel    // module my_app::text::format
```

## Imports (planned, phase 2)

```vel
import math
import math::{add, multiply as mul}
import text::format::pad_left
import std::io::print
```

Rules:

- `import path` brings the module name into scope. Use it as `math::add(1, 2)`.
- `import path::{a, b as c}` brings selected items into scope.
- `import path::*` brings all public items into scope. It is allowed but
  discouraged in libraries.
- The path starts at the current package. `std::` is the standard library.
  `pkg::name::` refers to a dependency (planned).
- Imports must be at the top of the file, before other items.
- Import cycles between modules are an error. The compiler reports the cycle.

## Visibility (planned, phase 2)

- Items are private to their module by default.
- `pub fn`, `pub struct`, `pub enum`, `pub const` make an item visible to
  other modules.
- `pub(pkg) fn` makes an item visible inside the package only.
- A private field of a struct is visible only inside the module that defines
  the struct.
- The compiler warns about unused imports and unused private items.

## Names (planned, phase 2)

- Modules and functions use `snake_case`.
- Types use `PascalCase`.
- Constants use `UPPER_SNAKE_CASE`.
- A module name must not start with a digit and must not be a keyword.

## The standard library (planned, phase 2)

The standard library is a set of modules under `std::`:

| Module | Contents |
| --- | --- |
| `std::io` | `print`, `println`, `read_line`, file read and write |
| `std::string` | `len`, `split`, `join`, `trim`, `contains`, `replace` |
| `std::collections` | `List`, `Map`, `Set` |
| `std::math` | `abs`, `min`, `max`, `sqrt`, `sin`, `cos`, `pi`, `e` |
| `std::fs` | files and folders |
| `std::net` | TCP and HTTP client |
| `std::time` | clock, sleep, duration |
| `std::random` | random numbers |
| `std::test` | test declarations and assertions |

In v0.1, `print` is a built-in function. It moves to `std::io` when modules
arrive, and stays available without an import for small programs.

## Compilation units

- The compiler compiles a package as one unit: the entry file plus every
  module it imports.
- Each module is type-checked once. Its public interface is stored in a
  `.veli` interface file (planned) so that unchanged modules are not checked
  again.
- Name mangling for the C back end: `vel_<module>_<name>` for functions in
  modules, `vel_<name>` for the single-file v0.1 core.

## Status

| Feature | Status |
| --- | --- |
| Single file, no imports | Implemented (v0.1 core) |
| `import` statements | Planned (phase 2) |
| `pub` visibility | Planned (phase 2) |
| Multi-file packages | Planned (phase 2) |
| Standard library modules | Planned (phase 2) |
| Interface files and incremental builds | Planned (phase 2) |
