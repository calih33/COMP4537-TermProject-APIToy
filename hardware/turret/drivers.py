"""Servo drivers: real hardware and simulated."""
import sys
from abc import ABC, abstractmethod

from .config import Config


class ServoDriver(ABC):
    @abstractmethod
    def set_angle(self, angle: float) -> None: ...
    @abstractmethod
    def detach(self) -> None: ...


class GpioServo(ServoDriver):
    """Hardware PWM servo through pigpio (needs the pigpiod daemon)."""
    def __init__(self, config: Config, pin: int = None):
        from gpiozero import AngularServo
        from gpiozero.pins.pigpio import PiGPIOFactory
        self._servo = AngularServo(config.servo_pin if pin is None else pin, min_angle=0, max_angle=180, initial_angle=None,
                                   min_pulse_width=config.servo_min_pulse,
                                   max_pulse_width=config.servo_max_pulse,
                                   pin_factory=PiGPIOFactory())

    def set_angle(self, angle: float) -> None:
        self._servo.angle = angle

    def detach(self) -> None:
        self._servo.detach()


class SimServo(ServoDriver):
    def __init__(self):
        self.angle = None
    def set_angle(self, angle: float) -> None:
        self.angle = angle
    def detach(self) -> None:
        self.angle = None


class HardwareFactory:
    """Builds real drivers on the Pi, fake ones in sim mode."""

    @staticmethod
    def servo(config: Config) -> ServoDriver:
        return HardwareFactory._make_servo(config, config.servo_pin)

    @staticmethod
    def pan_servo(config: Config) -> ServoDriver:
        return HardwareFactory._make_servo(config, config.pan_servo_pin)

    @staticmethod
    def _make_servo(config: Config, pin: int) -> ServoDriver:
        if config.sim:
            return SimServo()
        try:
            return GpioServo(config, pin)
        except Exception as e:
            sys.exit(f"Could not start the servo on GPIO {pin} ({e}). Is pigpiod running? "
                     "sudo systemctl enable --now pigpiod")
