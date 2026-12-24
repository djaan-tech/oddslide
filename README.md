![Oddslide](https://res.cloudinary.com/gljko2zb/image/upload/b_rgb:0d1117,f_jpg,q_auto,w_1200/v1798116738/tech/oddslide/oddslide-ascii.png)

# Oddslide

**HTML · CSS · JavaScript · Three.js · cannon-es · WebGL · localStorage**

Aplicación web para lanzar un dado y una moneda en 3D y consultar los resultados anteriores. Proyecto original de Daniel Jan y Alex Martinez.

[Abrir la demo en Vercel](https://djaan-oddslide.vercel.app/)

## Problema

Un lanzamiento tiene que producir un resultado coherente con la orientación final del objeto. Si la interfaz genera otro valor por separado, la cara visible puede contradecir el historial.

## Solución

Three.js dibuja un cubo con seis texturas y un cilindro con dos caras. Ambos siguen el gesto y se sueltan desde su posición actual. La velocidad y la dirección del tramo final del gesto determinan el impulso y el giro. Si mantienes quieto el puntero antes de soltar, el objeto cae por gravedad. También puedes pulsar el botón para obtener un lanzamiento aleatorio.

El motor cannon-es calcula los contactos en pasos de 1/180 de segundo. La moneda tiene la inercia de un disco macizo y puede rebotar de canto o balancearse al caer. En los límites de la pantalla se reserva espacio para que pueda tumbarse. Three.js interpola las posiciones y orientaciones para la frecuencia de cada pantalla. Al detenerse, se compara la normal de cada cara con la vertical para identificar el resultado.

La misma lectura actualiza el texto del resultado y el historial de ese navegador. Si una textura remota no carga, una etiqueta identifica la cara.

## Resultado

Se puede lanzar con el ratón, el dedo o el botón de la escena. El historial combina hasta 50 resultados por objeto, ordenados del más reciente al más antiguo. Abrir la escena no añade tiradas. El botón de limpieza borra ambos historiales.

## Instalación técnica

Desde la raíz, instala las dependencias con Node.js 22 o superior y sirve los archivos con Python 3.

```sh
npm ci
python -m http.server 8000 --bind 127.0.0.1
```

Abre [Oddslide en local](http://127.0.0.1:8000/) con WebGL activo y conexión a Internet para cargar Three.js y los recursos remotos.

### Despliegue automático

Cada cambio enviado a `main` en GitHub inicia un despliegue de producción en Vercel. Comprueba en el historial de despliegues que el commit coincide con el de GitHub y que su estado es `Ready`.

Vercel ejecuta las pruebas y genera `dist/` con `node build.mjs`. Cada compilación recupera las ocho texturas desde Cloudinary o, si aún faltan, desde la última versión publicada de Oddslide. Si ninguna fuente entrega un PNG válido, la compilación falla antes de sustituir la versión pública. Mantén el dominio actual hasta completar la migración a Cloudinary.

Ejecuta `npm test` para comprobar los gestos, los contactos del dado, las trayectorias a distintas frecuencias de pantalla, las rutas, las texturas y el historial.

## Enlaces

- [Escena del dado](Links/dice.html)
- [Escena de la moneda](Links/coin.html)
- [Historial](Links/history.html)
