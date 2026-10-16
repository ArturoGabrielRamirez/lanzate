import type { GuideSection } from '@/features/guide/types/guide.types';

export const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: 'productos',
    tag: 'PRODUCTOS — 01',
    title: 'Productos',
    hasNaviCoverage: true,
    items: [
      {
        id: 'productos-agregar',
        question: '¿Cómo agrego un producto?',
        answer: 'Andá a Productos en el menú y presioná el botón de agregar. Necesitás nombre, precio y stock mínimo. También podés pedírselo a Navi directamente.',
        naviQuestion: 'Quiero crear un producto nuevo',
      },
      {
        id: 'productos-editar-precio',
        question: '¿Cómo edito el precio de un producto?',
        answer: 'Desde la lista de productos, tocá el producto y editá el campo precio en la card de detalle. O decile a Navi el nombre del producto y el nuevo precio.',
        naviQuestion: 'Editar el precio de un producto',
      },
      {
        id: 'productos-buscar',
        question: '¿Cómo busco un producto?',
        answer: 'Usá el buscador en la parte superior de la sección Productos. También podés preguntarle a Navi por el nombre del producto.',
        naviQuestion: '¿Tengo el producto',
      },
      {
        id: 'productos-stock',
        question: '¿Cómo actualizo el stock?',
        answer: 'Desde el detalle del producto, en la card de inventario. También desde Navi si tenés el permiso de gestión de stock habilitado.',
        naviQuestion: 'Actualizar el stock de un producto',
      },
      {
        id: 'productos-listar',
        question: '¿Puedo ver todos mis productos?',
        answer: 'Sí, en la sección Productos están todos los activos. También podés pedirle a Navi que te liste el catálogo completo.',
        naviQuestion: '¿Cuántos productos activos tengo?',
      },
    ],
  },
  {
    id: 'metricas',
    tag: 'MÉTRICAS — 02',
    title: 'Métricas y ventas',
    hasNaviCoverage: true,
    items: [
      {
        id: 'metricas-ventas-mes',
        question: '¿Cómo veo mis ventas del mes?',
        answer: 'Entrá a Analíticas en el menú lateral. Muestra ingresos totales, cantidad de pedidos y comparación con el período anterior. Navi también puede darte un resumen rápido.',
        naviQuestion: '¿Cuánto vendí en los últimos 30 días?',
      },
      {
        id: 'metricas-mas-vendidos',
        question: '¿Cuáles son mis productos más vendidos?',
        answer: 'En la sección Analíticas, bajá hasta la tabla de productos. También podés preguntarle a Navi para un top 5 rápido.',
        naviQuestion: '¿Cuáles son mis productos más vendidos?',
      },
      {
        id: 'metricas-comparar',
        question: '¿Por qué bajaron mis ventas?',
        answer: 'Navi puede mostrarte los números de los últimos 30 días. Para comparar períodos más largos, usá la sección Analíticas.',
        naviQuestion: 'Mostrame mis métricas de ventas',
      },
    ],
  },
  {
    id: 'sucursales',
    tag: 'SUCURSALES — 03',
    title: 'Sucursales',
    hasNaviCoverage: true,
    items: [
      {
        id: 'sucursales-listar',
        question: '¿Cómo veo mis sucursales?',
        answer: 'En Operaciones → Sucursales. Navi también puede listártelas con nombre y dirección.',
        naviQuestion: '¿Cuáles son mis sucursales?',
      },
      {
        id: 'sucursales-agregar',
        question: '¿Cómo agrego una sucursal?',
        answer: 'Desde Operaciones → Sucursales → Agregar sucursal. Por ahora Navi no puede crear sucursales — es una acción que requiere configuración manual.',
      },
      {
        id: 'sucursales-principal',
        question: '¿Qué es la sucursal principal?',
        answer: 'Es la sucursal por defecto del punto de venta y la que recibe el stock inicial. No puede eliminarse, pero podés cambiarle el nombre y dirección.',
      },
    ],
  },
  {
    id: 'ordenes',
    tag: 'ÓRDENES — 04',
    title: 'Órdenes',
    hasNaviCoverage: false,
    comingSoonNote: 'Navi podrá consultar órdenes en una próxima actualización.',
    items: [
      {
        id: 'ordenes-procesar',
        question: '¿Cómo proceso una orden?',
        answer: 'En Órdenes, tocá la orden y podés cambiar su estado, agregar pagos o completarla desde el detalle.',
      },
      {
        id: 'ordenes-cancelar',
        question: '¿Cómo cancelo una orden?',
        answer: 'Desde el detalle de la orden, con el botón Cancelar. Solo está disponible si la orden no fue completada. Las órdenes canceladas quedan en el historial.',
      },
      {
        id: 'ordenes-reembolso',
        question: '¿Cómo hago un reembolso?',
        answer: 'Desde el detalle de la orden, con el botón Devolver. Podés procesar el reembolso por MercadoPago (si el pago fue por esa vía) o registrar uno manual.',
      },
    ],
  },
  {
    id: 'configuracion',
    tag: 'CONFIGURACIÓN — 05',
    title: 'Configuración',
    hasNaviCoverage: false,
    items: [
      {
        id: 'config-mp',
        question: '¿Cómo conecto MercadoPago?',
        answer: 'Andá a Configuración → Pagos → MercadoPago y seguí los pasos de autorización. Necesitás una cuenta de MercadoPago activa.',
      },
      {
        id: 'config-nombre-tienda',
        question: '¿Cómo cambio el nombre de la tienda?',
        answer: 'En Configuración → General, editá el campo nombre y guardá los cambios.',
      },
      {
        id: 'config-empleado',
        question: '¿Cómo invito a un empleado?',
        answer: 'Desde Operaciones → Empleados → Invitar empleado. Ingresá el email y asigná los permisos que necesite.',
      },
    ],
  },
];
