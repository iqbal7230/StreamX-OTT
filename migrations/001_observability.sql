CREATE TABLE IF NOT EXISTS monitored_services (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(120) NOT NULL UNIQUE,
    environment VARCHAR(40) NOT NULL DEFAULT 'development',
    host VARCHAR(255) NOT NULL,
    port INTEGER NOT NULL DEFAULT 8000,
    health_endpoint VARCHAR(255) NOT NULL DEFAULT '/api/v1/health/live',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL
);

CREATE TABLE IF NOT EXISTS monitored_hosts (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    host_name VARCHAR(255) NOT NULL,
    environment VARCHAR(40) NOT NULL DEFAULT 'development',
    host_type VARCHAR(40) NOT NULL DEFAULT 'application',
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    created_at DATETIME NOT NULL,
    updated_at DATETIME NOT NULL,
    INDEX ix_monitored_hosts_host_name (host_name)
);

CREATE TABLE IF NOT EXISTS collector_status (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    collector_name VARCHAR(100) NOT NULL,
    host_name VARCHAR(255) NOT NULL,
    status VARCHAR(20) NOT NULL,
    last_success_at DATETIME NULL,
    last_error_at DATETIME NULL,
    last_error_code VARCHAR(100) NULL,
    updated_at DATETIME NOT NULL,
    INDEX ix_collector_status_name (collector_name)
);

CREATE TABLE IF NOT EXISTS incidents (
    id INTEGER PRIMARY KEY AUTO_INCREMENT,
    service_name VARCHAR(120) NOT NULL,
    host_name VARCHAR(255) NULL,
    severity VARCHAR(20) NOT NULL,
    event_type VARCHAR(80) NOT NULL,
    message VARCHAR(500) NOT NULL,
    started_at DATETIME NOT NULL,
    resolved_at DATETIME NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    created_at DATETIME NOT NULL,
    INDEX ix_incidents_status_started (status, started_at)
);
