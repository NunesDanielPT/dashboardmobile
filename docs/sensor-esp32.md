# Sensor de temperatura e humidade (ESP32)

Há dois códigos para o ESP32 neste repositório:

| Pasta | Para quê |
|---|---|
| `esp32/relogio_sala/` | **O relógio da sala**: DHT11 + LCD 128x32 + display de 4 dígitos (TM1650). Mostra hora, temperatura e humidade nos ecrãs e responde ao dashboard em `/dados`. |
| `esp32/sensor_sala/` | Só sensor, sem ecrãs (SHT31 ou DHT22), com HTTP e MQTT opcional. |

### Relógio da sala (`esp32/relogio_sala/`)

1. Copia a pasta para o PC e põe lá também o `lcd128_32_io.h` (e o `.cpp`, se tiver) que já usavas.
2. Abre `relogio_sala.ino` e preenche `WIFI_NOME` e `WIFI_PASS`.
3. Liga o ESP32 ao PC por USB, escolhe **ESP32 Dev Module** e a porta COM, e carrega.
4. No arranque, o LCD mostra o IP (deve ser **192.168.0.80**). Depois volta à rotação hora → temperatura → humidade.
5. Testa no browser: `http://192.168.0.80/dados`.

O ESP32 fica sempre com o IP 192.168.0.80: liga-se primeiro por DHCP, copia o router e o DNS da tua rede e passa para o IP fixo.

---

O ESP32 lê o sensor e responde em `http://192.168.0.80/dados` com:

```json
{"temperatura": 21.4, "humidade": 58.0}
```

O dashboard vai lá buscar as leituras de X em X segundos (modo **HTTP**). Se preferires, o ESP32 também pode enviar as leituras por MQTT para o Mosquitto da stack (modo **MQTT**). Escolhes o modo em **Admin → Sensor da sala**.

## Material

| Peça | Notas |
|---|---|
| ESP32 DevKit (ESP32-WROOM-32) | Qualquer ESP32 com Wi-Fi serve |
| Sensor **SHT31** (recomendado) | Mais preciso (±0,3 °C) e estável |
| ou sensor **DHT22 / AM2302** | Mais barato, menos preciso |
| 4 fios dupont fêmea-fêmea | |
| Cabo USB de dados e um carregador | |

Afasta o sensor do próprio ESP32 e de fontes de calor (computador, monitor), senão a temperatura sai mais alta.

## Ligações

**SHT31 (I2C)**

| SHT31 | ESP32 |
|---|---|
| VIN | 3V3 |
| GND | GND |
| SDA | GPIO 21 |
| SCL | GPIO 22 |

**DHT22**

| DHT22 | ESP32 |
|---|---|
| + (VCC) | 3V3 |
| − (GND) | GND |
| OUT (dados) | GPIO 4 |

## 1. Preparar o Arduino IDE

**No PC (Windows):**

1. Instala o **Arduino IDE 2** em <https://www.arduino.cc/en/software>.
2. **Ficheiro → Preferências → URLs adicionais do gestor de placas**, cola:
   `https://espressif.github.io/arduino-esp32/package_esp32_index.json`
3. **Ferramentas → Placa → Gestor de placas**, procura **esp32** (da Espressif) e instala.
4. **Ferramentas → Gerir bibliotecas**, instala:
   - **Adafruit SHT31 Library** (se usares SHT31; aceita instalar as dependências)
   - **DHT sensor library** e **Adafruit Unified Sensor** (se usares DHT22)
   - **PubSubClient** de Nick O'Leary (só se usares MQTT)
5. Se o Windows não reconhecer o ESP32, instala o driver **CP210x** ou **CH340** (depende do chip USB da placa).

## 2. Configurar e carregar o código

1. Abre `esp32/sensor_sala/sensor_sala.ino`.
2. Na mesma pasta, copia `config.exemplo.h` para **`config.h`** e preenche:
   - nome e password do Wi-Fi
   - o IP fixo, que já vem como **192.168.0.80** (router 192.168.0.1)
   - o sensor que tens (`SENSOR_SHT31` ou `SENSOR_DHT22`)
3. **Ferramentas → Placa:** “ESP32 Dev Module”. **Porta:** a COM do ESP32.
4. Carrega em **Carregar** (seta). Se ficar em “Connecting…”, mantém o botão **BOOT** da placa carregado até começar a escrever.
5. Abre o **Monitor série** a 115200 baud. Deves ver:
   ```
   Ligado! IP: 192.168.0.80
   Leitura: {"temperatura":21.4,"humidade":58.0}
   ```

## 3. Testar

Abre no browser do PC `http://192.168.0.80/dados`. Deves ver a leitura em JSON.

**No servidor (ubuntusv2026), terminal:**
```bash
curl http://192.168.0.80/dados
```

Depois, em **Admin → Sensor da sala**, confirma o modo **HTTP** e o IP **192.168.0.80** e carrega em **Guardar**.

## Modo MQTT (opcional)

1. No `config.h`, descomenta `#define USAR_MQTT` e mete o IP do servidor em `MQTT_SERVIDOR`.
2. Volta a carregar o código.
3. No admin, escolhe o modo **MQTT** (o endereço `mqtt://mosquitto:1883` já está certo: é a porta dentro da stack). No ESP32, usa o IP do servidor e a porta **8291** (`MQTT_PORTA`).

Para ver as mensagens a chegar:

**No servidor (ubuntusv2026), terminal:**
```bash
docker exec -it dashboardmobile-mosquitto mosquitto_sub -t 'casa/sala/sensor' -v
```

## IP fixo pelo router (alternativa)

Em vez do IP fixo no código, podes comentar `#define IP_FIXO` e reservar o 192.168.0.80 para o ESP32 no router (DHCP → reserva de endereço, pelo MAC da placa, que aparece na lista de dispositivos).
