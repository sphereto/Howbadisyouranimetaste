# Contributing

Thanks for taking the time to contribute!

## Getting set up

1. Fork the repository and clone your fork.
2. Install dependencies: `npm install`
3. Run the tests to confirm everything works: `npm test`

## Making a change

1. Create a branch from `main`: `git checkout -b my-change`
2. Make your change and add or update tests.
3. Run `npm run ci` locally (typecheck, checks, tests, build).
4. Commit using clear messages (e.g. `fix: handle empty input`).
5. Open a pull request and fill in the template.

## Reporting bugs and requesting features

Use the issue templates. Include steps to reproduce, what you expected, and what happened.

## Code style

The project is strict TypeScript. CI runs the typecheck and tests; `npm run ci` runs the same steps.
