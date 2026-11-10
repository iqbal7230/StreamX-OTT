ALTER TABLE videos
    ADD COLUMN source_path VARCHAR(500) NULL,
    ADD COLUMN hls_path VARCHAR(500) NULL,
    ADD COLUMN processing_error VARCHAR(1000) NULL;

CREATE TABLE IF NOT EXISTS processing_jobs (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    video_id INTEGER NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'queued',
    error_message VARCHAR(1000) NULL,
    started_at DATETIME NULL,
    completed_at DATETIME NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX ix_processing_jobs_video_id (video_id),
    INDEX ix_processing_jobs_status (status),
    CONSTRAINT fk_processing_jobs_video_id FOREIGN KEY (video_id) REFERENCES videos(id)
);
