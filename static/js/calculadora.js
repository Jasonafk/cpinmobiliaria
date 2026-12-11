function convertir() {
    const valor = parseFloat(document.getElementById('valor').value);
    const desde = document.getElementById('unidad-origen').value;
    const hacia = document.getElementById('unidad-destino').value;
    
    if (isNaN(valor)) {
        alert("Por favor, ingresa un número válido");
        return;
    }

    // Factores de conversión base a Metros Cuadrados (m2)
    const factores = {
        m2: 1,
        ft2: 0.092903,
        v2: 0.698896,
        manzana: 6988.96
    };

    // Convertir a base (m2) y luego a la unidad destino
    const valorEnM2 = valor * factores[desde];
    const resultado = valorEnM2 / factores[hacia];

    document.getElementById('resultado').innerText = 
        `Resultado: ${resultado.toLocaleString(undefined, {maximumFractionDigits: 2})} ${hacia}`;
}