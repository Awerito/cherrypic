FROM python:3.14-slim AS base

# the dev compose mounts the source tree: keep bytecode out of it
ENV PYTHONDONTWRITEBYTECODE=1

WORKDIR /app

# the font the watermark is written in: the base image ships none.
# The package list is removed afterwards to keep the layer small
RUN apt-get update \
    && apt-get install -y --no-install-recommends fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt


# runs the test suite. The compose file mounts the source tree over /app
FROM base AS test

COPY requirements-dev.txt .
RUN pip install --no-cache-dir -r requirements-dev.txt

CMD ["pytest"]


# the image that gets deployed. It is the last stage, so a build that names
# no target produces it
FROM base

# the application alone: tests and their tooling stay out
COPY app app

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
