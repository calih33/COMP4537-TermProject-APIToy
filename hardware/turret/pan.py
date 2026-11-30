"""Pan axis: walks the stepper to a target angle on a background thread."""
import threading
import time

from .config import Config
from abc import ABC, abstractmethod

from .drivers import HardwareFactory, ServoDriver


class PanAxis(ABC):
    """Anything that can pan the turntable to an angle (degrees from the startup position)."""
    @abstractmethod
    def start(self) -> None: ...
    @property
    @abstractmethod
    def deg(self) -> float: ...
    @property
    @abstractmethod
    def target_deg(self) -> float: ...
    @property
    @abstractmethod
    def moving(self) -> bool: ...
    @abstractmethod
    def move_to(self, deg: float) -> None: ...
    @abstractmethod
    def stop(self) -> None: ...
    @abstractmethod
    def zero(self) -> None: ...
    @abstractmethod
    def release(self) -> None: ...

    def move_by(self, delta: float) -> None:
        self.move_to(self.target_deg + delta)


class ServoPan(PanAxis):
    """Pans with a servo (center = 90 degrees). Moves at a limited speed so a heavy plate isn't jerked."""
    CENTER = 90.0
    TICK = 0.02

    def __init__(self, config: Config, driver: ServoDriver):
        self._cfg = config
        self._driver = driver
        self._pos = 0.0         # degrees from center, as commanded
        self._target = 0.0
        self._offset = 0.0      # shifted by zero()
        self._thread = threading.Thread(target=self._run, daemon=True)

    def start(self) -> None:
        self._write()           # snap to center on startup
        self._thread.start()

    @property
    def deg(self) -> float:
        return self._pos

    @property
    def target_deg(self) -> float:
        return self._target

    @property
    def moving(self) -> bool:
        return abs(self._pos - self._target) > 1e-6

    def move_to(self, deg: float) -> None:
        limit = self._cfg.pan_limit_deg
        self._target = max(-limit, min(limit, deg))

    def stop(self) -> None:
        self._target = self._pos

    def zero(self) -> None:
        self._offset += self._pos
        self._pos = self._target = 0.0

    def release(self) -> None:
        self.stop()
        self._driver.detach()

    def _write(self) -> None:
        self._driver.set_angle(max(0.0, min(180.0, self.CENTER + self._offset + self._pos)))

    def _run(self) -> None:
        step = self._cfg.pan_servo_speed * self.TICK
        while True:
            if self.moving:
                diff = self._target - self._pos
                self._pos += max(-step, min(step, diff))
                self._write()
            time.sleep(self.TICK)


class PanFactory:
    @staticmethod
    def create(config: Config) -> PanAxis:
        return ServoPan(config, HardwareFactory.pan_servo(config))
