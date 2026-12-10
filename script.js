
// ==========================================
// CONFIGURACION GENERAL
// ==========================================

const URL_MODELO = "./modelo/";

const CONFIANZA_IDENTIFICACION = 0.50;
const CONFIANZA_CLASIFICACION = 0.75;

const INTERVALO_ANALISIS = 250;
const MAX_PREDICCIONES = 8;

let modelo;
let webcam = null;
let camaraActiva = false;
let animacion;
let cargandoModelo;
let operacion = 0;

let historialPredicciones = [];
let ultimoAnalisis = 0;

// ==========================================
// CLASES DEL MODELO
// ==========================================

const clases = {
    "01_Montana_Correcta": "Montaña",
    "02_Montana_Ajuste": "Montaña",
    "03_Arbol_Correcta": "Árbol",
    "04_Arbol_Ajuste": "Árbol",
    "05_Guerrero_Correcta": "Guerrero II",
    "06_Guerrero_Ajuste": "Guerrero II",
    "07_Silla_Correcta": "Silla",
    "08_Silla_Ajuste": "Silla",
    "09_Otras_Posiciones": "Otra posición"
};

// ==========================================
// AGRUPACION DE POSTURAS
// ==========================================

const grupos = [
    {
        nombre: "Montaña",
        referencia: "01_Montana_Correcta",
        variacion: "02_Montana_Ajuste"
    },
    {
        nombre: "Árbol",
        referencia: "03_Arbol_Correcta",
        variacion: "04_Arbol_Ajuste"
    },
    {
        nombre: "Guerrero II",
        referencia: "05_Guerrero_Correcta",
        variacion: "06_Guerrero_Ajuste"
    },
    {
        nombre: "Silla",
        referencia: "07_Silla_Correcta",
        variacion: "08_Silla_Ajuste"
    }
];

// ==========================================
// ELEMENTOS DE LA PAGINA
// ==========================================

const btnIniciar = document.getElementById("btn-iniciar");
const btnDetener = document.getElementById("btn-detener");
const archivo = document.getElementById("archivo");

const contenedor = document.getElementById("webcam-container");
const mensajeCamara = document.getElementById("mensaje-camara");
const imagenCargada = document.getElementById("imagen-cargada");

const postura = document.getElementById("postura-detectada");
const porcentaje = document.getElementById("porcentaje");
const barra = document.getElementById("barra-progreso");
const estado = document.getElementById("estado");
const predicciones = document.getElementById("predicciones");

// ==========================================
// CARGAR MODELO
// ==========================================

async function cargarModelo() {

    if (modelo) return modelo;

    if (!cargandoModelo) {

        estado.textContent =
            "Cargando inteligencia artificial...";

        cargandoModelo = tmImage.load(
            URL_MODELO + "model.json",
            URL_MODELO + "metadata.json"
        ).then(resultado => {

            modelo = resultado;

            console.log("Modelo cargado correctamente");

            estado.textContent =
                "Modelo listo para reconocer imágenes";

            return modelo;

        }).catch(error => {

            cargandoModelo = null;

            throw error;
        });
    }

    return cargandoModelo;
}

// ==========================================
// INICIAR CAMARA
// ==========================================

async function iniciarCamara() {

    detenerCamara();

    const turno = ++operacion;

    btnIniciar.disabled = true;
    archivo.disabled = true;

    historialPredicciones = [];
    ultimoAnalisis = 0;

    let nuevaCamara;

    try {

        await cargarModelo();

        nuevaCamara = new tmImage.Webcam(
            400,
            400,
            true
        );

        await nuevaCamara.setup();
        await nuevaCamara.play();

        if (turno !== operacion) {

            nuevaCamara.stop();

            return;
        }

        webcam = nuevaCamara;

        mensajeCamara.hidden = true;
        imagenCargada.hidden = true;

        contenedor.appendChild(webcam.canvas);

        camaraActiva = true;

        btnDetener.disabled = false;

        estado.textContent =
            "Estabilizando reconocimiento...";

        analizarCamara();

    } catch (error) {

        if (nuevaCamara) {

            nuevaCamara.stop();
        }

        if (turno !== operacion) return;

        detenerCamara();

        estado.textContent =
            "No se pudo iniciar la cámara o cargar el modelo";

        console.error(error);

    } finally {

        archivo.disabled = false;

        if (!camaraActiva) {

            btnIniciar.disabled = false;
        }
    }
}

// ==========================================
// ANALIZAR CAMARA EN TIEMPO REAL
// ==========================================

async function analizarCamara() {

    if (!camaraActiva || !webcam) return;

    const turno = operacion;

    try {

        webcam.update();

        const ahora = performance.now();

        if (
            ahora - ultimoAnalisis >= INTERVALO_ANALISIS
        ) {

            ultimoAnalisis = ahora;

            const resultados = await modelo.predict(
                webcam.canvas
            );

            if (
                !camaraActiva ||
                turno !== operacion
            ) return;

            historialPredicciones.push(resultados);

            if (
                historialPredicciones.length >
                MAX_PREDICCIONES
            ) {

                historialPredicciones.shift();
            }

            const resultadosEstables =
                calcularPromedio(resultados);

            if (
                historialPredicciones.length ===
                MAX_PREDICCIONES
            ) {

                mostrarResultados(resultadosEstables);

            } else {

                estado.textContent =
                    "Estabilizando reconocimiento...";

                encenderLuz("amarillo");
            }
        }

        animacion = requestAnimationFrame(
            analizarCamara
        );

    } catch (error) {

        if (turno !== operacion) return;

        detenerCamara();

        estado.textContent =
            "Error durante el reconocimiento";

        console.error(error);
    }
}

// ==========================================
// PROMEDIAR PREDICCIONES
// ==========================================

function calcularPromedio(resultados) {

    return resultados.map(resultado => {

        let suma = 0;

        historialPredicciones.forEach(prediccion => {

            const clase = prediccion.find(
                p => p.className === resultado.className
            );

            suma += clase ? clase.probability : 0;

        });

        return {

            className: resultado.className,

            probability:
                suma / historialPredicciones.length
        };
    });
}

// ==========================================
// DETENER CAMARA
// ==========================================

function detenerCamara() {

    operacion++;

    camaraActiva = false;

    historialPredicciones = [];
    ultimoAnalisis = 0;

    cancelAnimationFrame(animacion);

    if (webcam) {

        webcam.stop();
        webcam.canvas.remove();

        webcam = null;
    }

    mensajeCamara.hidden = false;
    imagenCargada.hidden = true;

    btnIniciar.disabled = false;
    btnDetener.disabled = true;

    limpiarResultados();
}

// ==========================================
// SUBIR Y ANALIZAR IMAGEN
// ==========================================

archivo.addEventListener("change", async function () {

    const seleccion = archivo.files[0];

    if (!seleccion) return;

    detenerCamara();

    const turno = ++operacion;

    const rutaImagen =
        window.URL.createObjectURL(seleccion);

    btnIniciar.disabled = true;
    archivo.disabled = true;

    try {

        await cargarModelo();

        imagenCargada.src = rutaImagen;

        await imagenCargada.decode();

        if (turno !== operacion) return;

        mensajeCamara.hidden = true;
        imagenCargada.hidden = false;

        estado.textContent = "Analizando imagen...";

        const resultados = await modelo.predict(
            imagenCargada
        );

        if (turno === operacion) {

            mostrarResultados(resultados);
        }

    } catch (error) {

        if (turno !== operacion) return;

        estado.textContent =
            "No se pudo analizar la imagen";

        console.error(error);

    } finally {

        window.URL.revokeObjectURL(rutaImagen);

        archivo.value = "";
        archivo.disabled = false;
        btnIniciar.disabled = false;
    }
});

// ==========================================
// OBTENER PROBABILIDAD DE UNA CLASE
// ==========================================

function obtenerProbabilidad(resultados, nombreClase) {

    const resultado = resultados.find(
        r => r.className === nombreClase
    );

    return resultado ? resultado.probability : 0;
}

// ==========================================
// IDENTIFICAR POSTURA AGRUPANDO CLASES
// ==========================================

function identificarPostura(resultados) {

    const posturasAgrupadas = grupos.map(grupo => {

        const referencia = obtenerProbabilidad(
            resultados,
            grupo.referencia
        );

        const variacion = obtenerProbabilidad(
            resultados,
            grupo.variacion
        );

        return {

            nombre: grupo.nombre,

            referencia: referencia,

            variacion: variacion,

            total: referencia + variacion
        };
    });

    const otrasPosiciones = obtenerProbabilidad(
        resultados,
        "09_Otras_Posiciones"
    );

    posturasAgrupadas.push({

        nombre: "Otra posición",

        referencia: 0,

        variacion: 0,

        total: otrasPosiciones
    });

    posturasAgrupadas.sort(
        (a, b) => b.total - a.total
    );

    return posturasAgrupadas[0];
}

// ==========================================
// MOSTRAR RESULTADOS
// ==========================================

function mostrarResultados(resultados) {

    const mejor = identificarPostura(resultados);

    const confianza = mejor.total;

    const valor = (
        confianza * 100
    ).toFixed(1);

    porcentaje.textContent = valor + "%";

    barra.style.width = valor + "%";

    apagarSemaforo();

    // CONFIANZA INSUFICIENTE PARA IDENTIFICAR

    if (
        confianza < CONFIANZA_IDENTIFICACION
    ) {

        postura.textContent = "Sin identificar";

        estado.textContent =
            "Confianza insuficiente para identificar";

        encenderLuz("amarillo");

        barra.style.background = "#eab308";

    // OTRAS POSICIONES

    } else if (
        mejor.nombre === "Otra posición"
    ) {

        postura.textContent = "Otra posición";

        estado.textContent =
            "No coincide con las posturas disponibles";

        encenderLuz("amarillo");

        barra.style.background = "#eab308";

    // POSTURA IDENTIFICADA

    } else {

        postura.textContent = mejor.nombre;

        // COINCIDENCIA CON LA REFERENCIA

        if (
            mejor.referencia >= CONFIANZA_CLASIFICACION
        ) {

            estado.textContent =
                "Coincide con la postura de referencia";

            encenderLuz("verde");

            barra.style.background = "#22c55e";

        // VARIACION DETECTADA

        } else if (
            mejor.variacion >= CONFIANZA_CLASIFICACION
        ) {

            estado.textContent =
                "Variación respecto a la referencia";

            encenderLuz("rojo");

            barra.style.background = "#ef4444";

        // CLASIFICACION TODAVIA INCIERTA

        } else {

            estado.textContent =
                "Postura identificada. Clasificación por confirmar.";

            encenderLuz("amarillo");

            barra.style.background = "#eab308";
        }
    }

    mostrarTodasLasPredicciones(resultados);
}

// ==========================================
// MOSTRAR LAS NUEVE CLASES
// ==========================================

function mostrarTodasLasPredicciones(resultados) {

    predicciones.replaceChildren();

    resultados.forEach(resultado => {

        const valor = (
            resultado.probability * 100
        ).toFixed(1);

        let nombre =
            clases[resultado.className] ||
            resultado.className;

        if (
            resultado.className.endsWith("_Correcta")
        ) {

            nombre += " - Referencia";

        } else if (
            resultado.className.endsWith("_Ajuste")
        ) {

            nombre += " - Variación";
        }

        const elemento = document.createElement("div");

        elemento.className = "prediccion";

        const info = document.createElement("div");

        info.className = "prediccion-info";

        const etiqueta = document.createElement("span");

        etiqueta.textContent = nombre;

        const valorTexto = document.createElement("span");

        valorTexto.textContent = valor + "%";

        info.append(etiqueta, valorTexto);

        const fondo = document.createElement("div");

        fondo.className = "prediccion-barra";

        const relleno = document.createElement("div");

        relleno.className = "prediccion-relleno";

        relleno.style.width = valor + "%";

        fondo.appendChild(relleno);

        elemento.append(info, fondo);

        predicciones.appendChild(elemento);
    });
}

// ==========================================
// CONTROL DEL SEMAFORO
// ==========================================

function apagarSemaforo() {

    document.querySelectorAll(".luz").forEach(luz => {

        luz.classList.remove("activo");

    });
}

function encenderLuz(color) {

    apagarSemaforo();

    document.getElementById(color)
        .classList.add("activo");
}

// ==========================================
// LIMPIAR RESULTADOS
// ==========================================

function limpiarResultados() {

    postura.textContent = "Sin detectar";

    porcentaje.textContent = "0%";

    barra.style.width = "0%";

    barra.style.background =
        "linear-gradient(90deg, #43866b, #78c69c)";

    estado.textContent = "Esperando una imagen";

    predicciones.replaceChildren();

    apagarSemaforo();
}

// ==========================================
// EVENTOS DE LOS BOTONES
// ==========================================

btnIniciar.addEventListener(
    "click",
    iniciarCamara
);

btnDetener.addEventListener(
    "click",
    detenerCamara
);

// DETENER CAMARA AL SALIR

window.addEventListener(
    "pagehide",
    detenerCamara
);

// ==========================================
// CARGAR MODELO AUTOMATICAMENTE
// ==========================================

cargarModelo().catch(error => {

    estado.textContent = "Error al cargar el modelo";

    console.error(error);
});
