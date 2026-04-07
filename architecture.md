```mermaid
flowchart TD

%% === Data Source ===
subgraph DataSource [Data Source]
    A0[PMS]
    A0 --> A1
end


%% === Data Igestion ===
subgraph DataSourceLayer [Data Source Layer]
    A1[PMS Config Loader]
    A2[PMS Connector]
    A3[MCP Transformer]
    A4[Validation Layer]
    A6[Queue Producer]
    A1 --> A2 --> A3 --> A4 --> A6
end

A6 --> B1
A4 --> C1

%% === Ingestion Layer ===
subgraph IngestionLayer [Ingestion Layer]
    B1[Queue Service Raw Events]
    B2[Flink Job]
end

B1 --> B2
B2 --> C1
B2 --> C2

%% === Storage Layer ===
subgraph StorageLayer [Storage Layer]
    C1[MiniO Parquet]
    C2[ClickHouse Raw]
end

C1 --> D1

%% === Compute Layer ===
subgraph ComputeLayer [Compute Layer]
    D1[Trino]
    D2[ML Service]
    D3[ClickHouse Data Marts]
    D1 --> D2 --> D3
end

D3 --> E3

%% === Serving Layer ===
subgraph ServingLayer [Serving Layer]
    E1[API Service]
    E2[Redis Cache]
    E3[ClickHouse Serving]
    E1 --> E2
    E1 --> E3
end

%% === Frontend ===
subgraph Frontend
    F1[Web App]
    F1 --> E1
end

%% === Observability ===
subgraph Observability
    G1[Prometheus + Grafana]
    G2[Jaeger]
    G3[Loki]
    G4[Kafka Lag Exporter]
    G5[Flink Metrics Exporter]
end


%% === Infra ===
subgraph Infra
    H1[Schema Registry]
    H2[Audit Log]
    H3[Snapshot Tables]
    H4[Lineage Tool]
end
```

