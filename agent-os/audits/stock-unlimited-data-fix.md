# Corrección de datos: productos ilimitados guardados como "controlados"

Aplicada el 2026-11-01 sobre la tienda `test` (Maxikiosco El Rincón, de jiamafox). Contexto en `inline-editing-and-stock-model.md` §1.

## Qué se cambió

Variantes que estaban con `track_inventory = true`, sin ninguna fila en `variant_inventory` y de productos sin control de vencimientos: se pasaron a `track_inventory = false`. Los productos cuyas variantes quedaron **todas** sin control se pasaron también a `track_inventory = false` (así la ficha dice "No rastreado" y no contradice a las variantes).

18 variantes, 11 productos.

| Producto | product_id | variant_id | SKU |
|---|---|---|---|
| Agua Mineral 500ml | prod-agua-001 | var-agua-001 | KSK-AGUA-001 |
| Alfajor Havanna Triple | prod-alfajor-001 | var-alfajor-001 | KSK-ALFAJOR-001 |
| Celular (8 variantes) | cmvol3pc8000emgua40rutp93 | cmvol3rph000vmguap77mw73l, cmvol3qki000lmgua5a80rxg6, cmvol3rha000tmguahqv2bdhj, cmvol3r0n000pmguaofo6r3if, cmvol3qal000jmgua2rdyqliv, cmvol3qsn000nmguap0rchmzp, cmvol3r8t000rmguafvl6a2fp, cmvol3rxb000xmgua4auzhauf | SKU-1063F7EA, SKU-116574DA, SKU-162DC549, SKU-3DB9308E, SKU-69DEC98E, SKU-890309BC, SKU-A1A55450, SKU-ACDF36BA |
| Cigarrillos Marlboro x20 | prod-cigarr-001 | var-cigarr-001 | KSK-CIGARR-001 |
| Coca Cola de 3 litros | cmuoqqpfs000bwwuat6ss8c2l | cmupu3dov000284uadfxdyjl0 | AI-1790811184403-1UMM1 |
| CocaCola | cmvolf3sa0010mgua89ecd5ie | cmvolf41u0012mguars48fcv9 | SKU-7C54ED41 |
| Cosito | cmuuh2khd0000w4uakfxp7e27 | cmuuh2kk10001w4uae1zhdcrh | SKU-1791157737381 |
| Cosito | cmuuhmb0m0003w4uao6z7wd29 | cmuuhmb440004w4uaz88h75a8 | SKU-1791158657845 |
| Fernet Branca | cmuoqqpfx000cwwuag0ngyso6 | cmuoqqpi4000ewwua673tu5ha | AI-1790811184407-SZP5Z |
| Papas Lays Clásicas 55g | prod-papas-001 | var-papas-001 | KSK-PAPAS-001 |
| Yerba Cruz de Malta 500g | prod-yerba-001 | var-yerba-001 | KSK-YERBA-001 |

## Cómo revertirlo

```sql
update product_variants set track_inventory = true where id in (<los variant_id de la tabla>);
update products set track_inventory = true where id in (<los product_id de la tabla>);
```

## Lo que no se tocó

Tiendas de otras cuentas con el mismo estado (`lo-de-mauri` y `lo-de-mauri-x-…`: 18 variantes, de horacio.estevez; `a3-measure`: 3 variantes). Con la regla nueva siguen mostrando "Sin stock" hasta que su dueño decida.
