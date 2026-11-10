ALTER TABLE playback_events
    ADD COLUMN startup_seconds DOUBLE NULL,
    ADD COLUMN rebuffer_seconds DOUBLE NULL;
