from __future__ import annotations

import logging
import os
import threading
import time
from datetime import datetime, timezone
from typing import Any

import psutil

from app.observability import metrics

logger = logging.getLogger(__name__)


class InfrastructureCollector:
    def __init__(self) -> None:
        self.started_at = time.monotonic()
        self._lock = threading.Lock()
        self._snapshot: dict[str, Any] = {"collector": {"status": "starting"}}

    def collect(self) -> dict[str, Any]:
        now = datetime.now(timezone.utc)
        try:
            cpu = self._collect_cpu()
            memory = self._collect_memory()
            disk = self._collect_disk()
            network = self._collect_network()
            process = self._collect_process()
            snapshot = {
                "timestamp": now,
                "cpu": cpu,
                "memory": memory,
                "disk": disk,
                "network": network,
                "process": process,
                "collector": {"status": "healthy", "last_success_at": now},
            }
            metrics.COLLECTOR_SUCCESS.set(now.timestamp())
            metrics.COLLECTOR_HEALTH.set(1)
            with self._lock:
                self._snapshot = snapshot
            return snapshot
        except (OSError, psutil.Error) as exc:
            metrics.COLLECTOR_FAILURES.inc()
            metrics.COLLECTOR_HEALTH.set(0)
            logger.exception("Infrastructure collection failed")
            with self._lock:
                self._snapshot = {
                    **self._snapshot,
                    "collector": {"status": "unhealthy", "last_error": type(exc).__name__},
                }
            return self._snapshot

    def snapshot(self) -> dict[str, Any]:
        with self._lock:
            return self._snapshot.copy()

    def _collect_cpu(self) -> dict[str, Any]:
        per_core = psutil.cpu_percent(interval=None, percpu=True)
        usage = psutil.cpu_percent(interval=None)
        metrics.CPU_USAGE.set(usage)
        for index, value in enumerate(per_core):
            metrics.CPU_CORE_USAGE.labels(str(index)).set(value)
        try:
            load = os.getloadavg()
        except (AttributeError, OSError):
            load = None
        if load:
            for period, value in zip(("1m", "5m", "15m"), load):
                metrics.LOAD_AVERAGE.labels(period).set(value)
        return {"usage_percent": usage, "per_core_percent": per_core, "load_average": load}

    def _collect_memory(self) -> dict[str, Any]:
        virtual = psutil.virtual_memory()
        swap = psutil.swap_memory()
        metrics.MEMORY_TOTAL.set(virtual.total)
        metrics.MEMORY_USED.set(virtual.used)
        metrics.MEMORY_AVAILABLE.set(virtual.available)
        metrics.MEMORY_USAGE.set(virtual.percent)
        metrics.SWAP_USAGE.set(swap.percent)
        return {"total_bytes": virtual.total, "used_bytes": virtual.used, "available_bytes": virtual.available,
                "usage_percent": virtual.percent, "swap_usage_percent": swap.percent}

    def _collect_disk(self) -> list[dict[str, Any]]:
        mount = os.path.abspath(os.sep)
        usage = psutil.disk_usage(mount)
        metrics.DISK_TOTAL.labels(mount).set(usage.total)
        metrics.DISK_USED.labels(mount).set(usage.used)
        metrics.DISK_FREE.labels(mount).set(usage.free)
        metrics.DISK_USAGE.labels(mount).set(usage.percent)
        return [{"mountpoint": mount, "total_bytes": usage.total, "used_bytes": usage.used,
                 "free_bytes": usage.free, "usage_percent": usage.percent}]

    def _collect_network(self) -> list[dict[str, Any]]:
        result = []
        for interface, stats in psutil.net_io_counters(pernic=True).items():
            metrics.NETWORK_BYTES.labels(interface, "received").set(stats.bytes_recv)
            metrics.NETWORK_BYTES.labels(interface, "transmitted").set(stats.bytes_sent)
            metrics.NETWORK_PACKETS.labels(interface, "received").set(stats.packets_recv)
            metrics.NETWORK_PACKETS.labels(interface, "transmitted").set(stats.packets_sent)
            metrics.NETWORK_ERRORS.labels(interface, "received").set(stats.errin)
            metrics.NETWORK_ERRORS.labels(interface, "transmitted").set(stats.errout)
            metrics.NETWORK_DROPS.labels(interface, "received").set(stats.dropin)
            metrics.NETWORK_DROPS.labels(interface, "transmitted").set(stats.dropout)
            result.append({"interface": interface, "bytes_received": stats.bytes_recv,
                           "bytes_transmitted": stats.bytes_sent, "packets_received": stats.packets_recv,
                           "packets_transmitted": stats.packets_sent, "errors_received": stats.errin,
                           "errors_transmitted": stats.errout, "drops_received": stats.dropin,
                           "drops_transmitted": stats.dropout})
        return result

    def _collect_process(self) -> dict[str, Any]:
        process = psutil.Process(os.getpid())
        memory = process.memory_info()
        cpu = process.cpu_percent(interval=None)
        threads = process.num_threads()
        try:
            open_files = len(process.open_files())
        except (OSError, psutil.Error):
            open_files = None
        metrics.PROCESS_CPU.set(cpu)
        metrics.PROCESS_MEMORY.set(memory.rss)
        metrics.PROCESS_THREADS.set(threads)
        if open_files is not None:
            metrics.PROCESS_OPEN_FILES.set(open_files)
        uptime = time.monotonic() - self.started_at
        metrics.PROCESS_UPTIME.set(uptime)
        return {"cpu_percent": cpu, "memory_bytes": memory.rss, "threads": threads,
                "open_files": open_files, "uptime_seconds": uptime}
