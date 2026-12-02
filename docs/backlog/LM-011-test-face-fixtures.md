# LM-011 — Generated test-face fixtures

- **Status:** todo
- **Type:** test-data
- **Size:** M
- **Depends on:** LM-007
- **Specs:** [02-product.md](../02-product.md) P-11; capture.md R-CP-61, AC-CP-3, AC-CP-5; domain-construction.md §10 (fixtures), AC-19, R-IN-3; privacy.md R-PV-27

## Goal

Add the generated-face fixture set the ADR allows, with source and licence recorded per file, covering the poses the tests and spikes need.

## Scope

**In:**
- Fixture images of generated faces across the P-02 range (front, turned, tilted, leaning), as far as the source allows; metadata stripped.
- A sources file listing each image's source, generator, licence and pose notes.
- A few special fixtures named by the specs: an asymmetric face with a marker for mirror checks (AC-CP-5), a JPEG with EXIF orientation 6 and GPS tags made from a generated face (AC-CP-3), faces for sign tests of the pose conventions (R-IN-3).
- A test that every fixture file is listed in the sources file and has no EXIF/XMP block except the deliberate AC-CP-3 fixture.

**Out:** landmark results for the fixtures (LM-035); calibration photos (LM-063).

## Acceptance

- The sources-file test passes; no fixture lacks a source or licence.
- Fixtures are not bundled into production builds (checked later by AC-CP-40 in LM-059).

## Notes

- Blocked until LM-007 is accepted (which needs the user's source).
- No real person's face (C-09).
