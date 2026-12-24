![Oddslide](https://res.cloudinary.com/gljko2zb/image/upload/b_rgb:0d1117,f_jpg,q_auto,w_1200/v1798116738/tech/oddslide/oddslide-ascii.png)

# Oddslide

**HTML · CSS · JavaScript · Three.js · WebGL · localStorage**

Aplicación web para lanzar un dado y una moneda en 3D y consultar los resultados anteriores. Proyecto original de Daniel Jan y Alex Martinez.

[Abrir la demo en Vercel](https://oddslide.vercel.app/)

## Problema

Un lanzamiento tiene que producir un resultado coherente con la orientación final del objeto. Si la interfaz genera otro valor por separado, la cara visible puede contradecir el historial.

## Solución

Three.js dibuja un cubo con seis texturas y un cilindro con dos caras. Al soltar el objeto, el desplazamiento del puntero aporta parte del impulso. La simulación aplica gravedad, rebotes y amortiguación. Cuando termina, compara las normales de las caras con la vertical para identificar la que ha quedado arriba.

La misma lectura actualiza el texto del resultado y el historial de ese navegador. Si una textura remota no carga, una etiqueta identifica la cara.

## Resultado

Se puede lanzar con el ratón, el dedo o el botón de la escena. El historial combina hasta 50 resultados por objeto, ordenados del más reciente al más antiguo. Abrir la escena no añade tiradas. El botón de limpieza borra ambos historiales.

## Instalación técnica

Desde la raíz, ejecuta con Python 3:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Abre [Oddslide en local](http://127.0.0.1:8000/) con WebGL activo y conexión a Internet para cargar Three.js y los recursos remotos.

### Despliegue automático

Cada cambio enviado a `main` en GitHub inicia un despliegue de producción en Vercel. Comprueba en el historial de despliegues que el commit coincide con el de GitHub y que su estado es `Ready`.

Vercel ejecuta las pruebas y genera `dist/` con `node build.mjs`. Cada compilación recupera las ocho texturas desde Cloudinary o, si aún faltan, desde la última versión publicada de Oddslide. Si ninguna fuente entrega un PNG válido, la compilación falla antes de sustituir la versión pública. Mantén el dominio actual hasta completar la migración a Cloudinary.

Ejecuta `node --test` con Node.js 22 o superior para comprobar las rutas internas, las referencias a texturas y la conservación del historial. Para verificar la escena, lanza cada objeto, comprueba el resultado en el historial y limpia la tabla.

## Enlaces

- [Escena del dado](Links/dice.html)
- [Escena de la moneda](Links/coin.html)
- [Historial](Links/history.html)
