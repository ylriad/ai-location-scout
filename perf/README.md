# Замеры производительности (ПР7)

```bash
pip install psutil matplotlib          # необязательно: RSS процесса и график
python perf/benchmark.py --label before --profile
```

Результаты: `perf/results/<label>.json`, график `perf/results/scale_<label>.png`.
Сравнение двух прогонов: `python perf/benchmark.py --compare before after`.
По умолчанию сеть отключается (автономный режим) – так результаты воспроизводимы.
Флаг `--online` включает реальные обращения к Krisha.kz, 2GIS и hh.ru.
