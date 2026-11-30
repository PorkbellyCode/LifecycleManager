# src/platform

expo-notifications, expo-background-task 같은 OS 기능 어댑터 (W07~).
도메인은 "언제"만 계산하고, 실제 예약은 여기서 한다.

`systemClock`(기기 시각), `systemRandom`(기기 난수)도 여기 있다. 도메인은 `Clock`·`Random` 인터페이스만 알고, DataProvider가 이것들을 주입한다.
