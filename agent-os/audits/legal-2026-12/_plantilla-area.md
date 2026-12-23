<!-- Plantilla de informe de área. Copiala a NN-<área>.md y completala. No borres títulos. Reglas generales: spec.md sección 4. -->

# Área NN: <nombre>

## Encabezado
| Campo | Valor |
| Área | NN <nombre> |
| Versión auditada | v0.116.0 (commit <hash corto>) |
| Fecha | AAAA-MM-DD |
| Auditado por | subagente <n> (ola A|B) |
| Verificado por | (se completa en la etapa 6 u 11) |
| Estado | borrador | verificado | cerrado |

> Versión provisoria, sin revisión profesional. No es asesoramiento legal.

## 0. Resumen ejecutivo
(5 líneas máximo: qué se encontró, cuántas brechas por severidad, qué es lo más grave.)

## 1. Qué dicen los textos
Tabla: ID de afirmación (T-NN-xx) | texto (cita corta, sin parafrasear) | dónde (archivo y sección: 01 cl. 5.3, provisional/02 §4, messages/es.json clave) | cobertura (borrador / provisional / pantalla)

## 2. Qué hace la app
Tabla: ID (A-NN-xx) | qué hace | evidencia `ruta:línea` | estado (verificado | no verificado)
(Incluye las tablas y columnas del schema con datos personales, con `prisma/schema.prisma:línea`.)

## 3. Matriz texto dice / app hace / brecha
Tabla: ID de brecha (L-NN-xx) | texto dice (T-..) | app hace (A-..) | brecha (una frase) | severidad | esfuerzo | tipo de arreglo (texto | código | proceso | decisión del titular | abogada) | ¿entra en 06?
Una fila por cada discrepancia, **también las del tipo «el texto promete algo que la app no hace»** y las del tipo «la app hace algo que ningún texto menciona».

## 4. Otros países
Tabla: tema | qué cambia | evidencia en el código | norma (con fuente comprobada o `a confirmar`)

## 5. Referencias normativas
Tabla: norma | artículo o punto | para qué se usa | fuente consultada y fecha (o `a confirmar`)

## 6. No verificado
Lista: cada cosa que no se pudo comprobar y por qué (no se encontró, hace falta acceso a Vercel o Supabase, hace falta saber qué contrató el titular, etc.).

## 7. Para la abogada
Solo lo que necesita criterio profesional. Cada ítem: pregunta, por qué importa, ID de brecha relacionado, si ya está en 07 (número) o es nuevo.

## 8. Cambios sugeridos en la app
Tabla: cambio | archivos probables | ID de brecha | tamaño | ¿pisa zona de Horacio o compartida? (tienda pública, migraciones, permisos de empleados, `.env`)

## 9. Hallazgos para otra área
Lo que se vio de paso y es de otro informe. El agente **no lo escribe en el informe de otra área**: lo deja acá y el coordinador lo reparte en la etapa 12.

## 10. Criterio de terminado (casillas que el agente marca)

---

### 5.1 Severidad (cuatro valores, definición operativa)

| Severidad | Cuándo se asigna |
|---|---|
| **bloquea lanzar** | Hay que resolverlo antes de abrir la app a personas fuera del círculo de la beta cerrada: un texto que afirma lo contrario de lo que el sistema hace, un dato sensible expuesto o sin base visible, una obligación de información al consumidor que falta y que aplica desde el primer pedido real. |
| **bloquea cobrar** | Se puede operar sin cobrar, pero no cobrar suscripciones o comisiones hasta resolverlo (régimen impositivo, comprobante, baja de la suscripción, cláusulas de precio y comisión). |
| **corregir pronto** | Riesgo real pero acotado, con un arreglo claro; resolver en las primeras ramas después del lanzamiento. |
| **puede esperar** | Mejora, buena práctica o riesgo que crece con la escala (por ejemplo, otros países cuando todavía no hay usuarios de ahí). |

Si la severidad depende de una norma que está `a confirmar`, la fila lo dice («condicionada a confirmar la norma X») y no se presenta como firme.

Regla: la severidad la propone el agente de área y la fija el coordinador en el consolidado. Cuando hay duda entre dos valores, se pone el **más grave** y se anota la duda. La severidad es una **valoración de riesgo del proyecto, no un dictamen jurídico**, y se rotula así en el consolidado.

### 5.2 Esfuerzo

`S` (hasta medio día), `M` (1 a 2 días), `L` (3 días o más), más el tipo: **texto** (solo redacción), **código** (cambio en la app), **proceso** (algo que hace una persona: inscripción, contrato, aviso), **decisión** (la toma el titular), **abogada**. Un arreglo puede combinar tipos (por ejemplo `M código + texto`).
