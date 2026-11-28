let total = 0;

const serialport = require('serialport');
const express = require('express');
const mysql = require('mysql2');

const SERIAL_BAUD_RATE = 9600;
const SERVIDOR_PORTA = 3300;

const HABILITAR_OPERACAO_INSERIR = true;

const serial = async (
    valorSensorUltrassonico
) => {

    // conexão com o banco de dados MySQL
    let poolBancoDados = mysql.createPool(
        {
            host: 'localhost',
            user: 'flowmarket_api',
            password: '1408Tech!',
            database: 'flowmarket',
            port: 3307
        }
    ).promise();

    const portas = await serialport.SerialPort.list();
    const portaArduino = portas.find((porta) => porta.vendorId == 2341 && porta.productId == 43);
    if (!portaArduino) {
        throw new Error('O arduino não foi encontrado em nenhuma porta serial');
    }

    const arduino = new serialport.SerialPort(
        {
            path: portaArduino.path,
            baudRate: SERIAL_BAUD_RATE
        }
    );

    arduino.on('open', () => {
        console.log(`A leitura do arduino foi iniciada na porta ${portaArduino.path} utilizando Baud Rate de ${SERIAL_BAUD_RATE}`);
    });

    arduino.pipe(new serialport.ReadlineParser({ delimiter: '\r\n' })).on('data', async (data) => {
        const valores = data.split(';');
        console.log(valores);

        const sensorUltrassonico = parseInt(valores[0]);
        const sensorID = parseInt(valores[1]);

        valorSensorUltrassonico.push(sensorUltrassonico);

        if (HABILITAR_OPERACAO_INSERIR) {
            let random1 = Math.round(Math.random())
            let random2 = Math.round(Math.random())

            console.log("valores inseridos no banco:  Valor de Presença(" + sensorUltrassonico + "), SensorID(" + sensorID + ')');
            // Este insert irá inserir os dados na tabela "leitura"
            await poolBancoDados.execute(
                'INSERT INTO leitura (fk_sensor, valor_leitura) VALUES (?, ?)',
                [sensorID, sensorUltrassonico]
            );
            await poolBancoDados.execute(
                'INSERT INTO leitura (fk_sensor, valor_leitura) VALUES (?, ?)',
                [2, random1]
            );
            await poolBancoDados.execute(
                'INSERT INTO leitura (fk_sensor, valor_leitura) VALUES (?, ?)',
                [3, random2]
            );

            if (sensorUltrassonico == 1 && random1 == 1 && random2 == 1) {
                await poolBancoDados.execute(
                    'INSERT INTO alerta (fk_caixa, fk_mercado, duracao) VALUES (?, ?, ?)',
                    [1, 1, 1]
                );
            }

        }
    });

    arduino.on('error', (mensagem) => {
        console.error(`Erro no arduino (Mensagem: ${mensagem})`)
    });
}

const servidor = (
    valorSensorUltrassonico
) => {
    const app = express();

    app.use((request, response, next) => {
        response.header('Access-Control-Allow-Origin', '*');
        response.header('Access-Control-Allow-Headers', 'Origin, Content-Type, Accept');
        next();
    });

    app.listen(SERVIDOR_PORTA, () => {
        console.log(`API executada com sucesso na porta ${SERVIDOR_PORTA}`);
    });

    app.get('/sensores/ultrassonico', (_, response) => {
        return response.json(valorSensorUltrassonico);
    });
}

(async () => {
    const valorSensorUltrassonico = [];

    await serial(
        valorSensorUltrassonico
    );

    servidor(
        valorSensorUltrassonico
    );
})();