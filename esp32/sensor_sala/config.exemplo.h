// Copia este ficheiro para "config.h" (na mesma pasta) e preenche com os teus dados.
// O config.h não vai para o GitHub (está no .gitignore).

#pragma once

// ---------- Wi-Fi de casa ----------
#define WIFI_NOME     "NomeDaRede"
#define WIFI_PASSWORD "PasswordDaRede"

// ---------- IP fixo do ESP32 ----------
// Comenta a linha IP_FIXO para usar DHCP (o router escolhe o IP)
#define IP_FIXO
#define IP_ESP32    192, 168, 0, 80
#define IP_ROUTER   192, 168, 0, 1
#define MASCARA     255, 255, 255, 0
#define DNS         192, 168, 0, 1

// ---------- Servidor web (modo HTTP no painel de admin) ----------
// O dashboard pede http://192.168.0.80/dados
#define PORTA_WEB 80

// ---------- MQTT (opcional, modo MQTT no painel de admin) ----------
// Comenta a linha USAR_MQTT se só usares o modo HTTP
// #define USAR_MQTT
#define MQTT_SERVIDOR "192.168.0.50"   // IP do servidor Ubuntu
#define MQTT_PORTA    8291   // porta MQTT_PORTA da stack
#define MQTT_TOPICO   "casa/sala/sensor"

// ---------- Sensor: descomenta UM dos dois ----------
#define SENSOR_SHT31      // SHT31 (I2C) — mais preciso, recomendado
// #define SENSOR_DHT22   // DHT22 / AM2302 — mais barato
#define PINO_DHT 4        // só usado com o DHT22

// De quanto em quanto tempo lê o sensor (milissegundos)
#define INTERVALO_MS 10000
