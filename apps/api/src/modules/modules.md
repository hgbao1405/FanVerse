# Domain module placement

This directory is the Modular Monolith boundary. Phase 4 adds only the cross-cutting health module. Product domains are introduced in later phases according to `docs/architecture/system.md`; controllers must call application services and must not inject Mongoose models directly.
