import { useState, useEffect } from 'react';
import { collection, getDocs, doc, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { DollarSign, Users, Receipt, Printer, Trash2 } from 'lucide-react';

const CierreCaja = () => {
  const [pagosHoy, setPagosHoy] = useState([]);
  const [loading, setLoading] = useState(true);
  const [totalRecaudado, setTotalRecaudado] = useState(0);

  const fechaActual = new Date();
  const diaHoy = fechaActual.getDate();
  const mesHoy = fechaActual.getMonth() + 1;
  const anioHoy = fechaActual.getFullYear();
  const hoyTexto = `${diaHoy}/${mesHoy}/${anioHoy}`;

  useEffect(() => {
    cargarPagosHoy();
  }, []);

  const cargarPagosHoy = async () => {
    try {
      setLoading(true);
      
      const q = collection(db, 'pagos');
      const snapshot = await getDocs(q);
      
      const pagosDelDia = [];
      let sumaTotal = 0;

      snapshot.docs.forEach(documento => {
        const data = documento.data();
        let esPagoDeHoy = false;

        if (data.fecha && typeof data.fecha === 'string') {
          const textoLimpio = data.fecha.trim().replace(/-/g, '/');
          const partes = textoLimpio.split('/');

          if (partes.length === 3) {
            const p1 = parseInt(partes[0]);
            const p2 = parseInt(partes[1]);
            const p3 = parseInt(partes[2]);

            let diaPago, mesPago, anioPago;

            if (p1 > 1000) { 
              anioPago = p1; mesPago = p2; diaPago = p3;
            } else { 
              anioPago = p3; mesPago = p2; diaPago = p1;
            }

            if (diaPago === diaHoy && mesPago === mesHoy && anioPago === anioHoy) {
              esPagoDeHoy = true;
            }
          }
        }

        if (esPagoDeHoy) {
          pagosDelDia.push({ id: documento.id, ...data });
          sumaTotal += parseFloat(data.monto || 0);
        }
      });

      pagosDelDia.sort((a, b) => {
        const tiempoA = a.createdAt?.seconds || 0;
        const tiempoB = b.createdAt?.seconds || 0;
        return tiempoB - tiempoA;
      });

      setPagosHoy(pagosDelDia);
      setTotalRecaudado(sumaTotal);
      setLoading(false);

    } catch (error) {
      console.error("Error al cargar cierre de caja:", error);
      setLoading(false);
    }
  };

  // NUEVA FUNCIÓN: Eliminar Pago
  const handleEliminarPago = async (id, monto) => {
    // Pedimos confirmación al usuario
    const confirmar = window.confirm("¿Estás seguro de que deseas eliminar este pago? Esta acción no se puede deshacer.");
    
    if (confirmar) {
      try {
        // 1. Lo borramos de Firebase
        await deleteDoc(doc(db, 'pagos', id));
        
        // 2. Actualizamos la lista de pagos en la pantalla (quitamos el borrado)
        const nuevaListaPagos = pagosHoy.filter((pago) => pago.id !== id);
        setPagosHoy(nuevaListaPagos);
        
        // 3. Restamos el dinero del total recaudado
        setTotalRecaudado((prevTotal) => prevTotal - parseFloat(monto));
        
        alert("Pago eliminado correctamente.");
      } catch (error) {
        console.error("Error al eliminar el pago:", error);
        alert("Hubo un error al intentar eliminar el pago.");
      }
    }
  };

  const formatearMoneda = (cantidad) => {
    return `Q${parseFloat(cantidad).toFixed(2)}`;
  };

  if (loading) return <div className="p-6 text-center">Cargando cierre de caja...</div>;

  return (
    <div className="space-y-6 p-4">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-bold text-gray-800">Cierre de Caja Diario</h2>
        <button 
          onClick={() => window.print()} 
          className="flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Printer size={20} /> Imprimir Reporte
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-br from-green-500 to-green-600 p-6 rounded-xl shadow-lg text-white">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-green-100 text-sm font-medium uppercase tracking-wider">Total Recaudado Hoy</p>
              <h3 className="text-4xl font-black mt-1">{formatearMoneda(totalRecaudado)}</h3>
            </div>
            <div className="bg-white/20 p-3 rounded-lg">
              <DollarSign size={32} />
            </div>
          </div>
          <p className="mt-4 text-green-100 text-sm font-bold">
            Mostrando cobros del: {hoyTexto}
          </p>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
          <div className="flex items-center gap-4">
            <div className="bg-blue-100 p-3 rounded-full text-blue-600">
              <Receipt size={24} />
            </div>
            <div>
              <p className="text-gray-500 text-sm">Cantidad de Pagos</p>
              <h4 className="text-2xl font-bold text-gray-800">{pagosHoy.length} recibos</h4>
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-md border border-gray-100">
          <div className="flex items-center gap-4">
            <div className="bg-purple-100 p-3 rounded-full text-purple-600">
              <Users size={24} />
            </div>
            <div>
              <p className="text-gray-500 text-sm">Promedio por Pago</p>
              <h4 className="text-2xl font-bold text-gray-800">
                {pagosHoy.length > 0 ? formatearMoneda(totalRecaudado / pagosHoy.length) : 'Q0.00'}
              </h4>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100">
        <div className="p-4 border-b border-gray-100 bg-gray-50">
          <h3 className="font-bold text-gray-700">Detalle de Cobros del Día</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="bg-gray-50 text-left text-xs uppercase text-gray-500 font-semibold">
                <th className="px-6 py-4">Cliente</th>
                <th className="px-6 py-4">Monto</th>
                <th className="px-6 py-4">Notas</th>
                <th className="px-6 py-4 text-center">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {pagosHoy.length === 0 ? (
                <tr>
                  <td colSpan="4" className="px-6 py-10 text-center text-gray-500">
                    No se han registrado pagos el día de hoy.
                  </td>
                </tr>
              ) : (
                pagosHoy.map((pago) => (
                  <tr key={pago.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4 font-medium text-gray-800">{pago.clienteNombre || pago.cliente || 'Desconocido'}</td>
                    <td className="px-6 py-4 font-bold text-green-600">{formatearMoneda(pago.monto)}</td>
                    <td className="px-6 py-4 text-gray-500 text-sm">{pago.notas || 'Sin notas'}</td>
                    <td className="px-6 py-4 text-center">
                      <button 
                        onClick={() => handleEliminarPago(pago.id, pago.monto)}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded-lg transition-colors"
                        title="Eliminar este pago"
                      >
                        <Trash2 size={20} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {pagosHoy.length > 0 && (
              <tfoot className="bg-gray-50 font-bold">
                <tr>
                  <td className="px-6 py-4 text-right" colSpan="2">TOTAL FINAL:</td>
                  <td className="px-6 py-4 text-green-700">{formatearMoneda(totalRecaudado)}</td>
                  <td></td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

export default CierreCaja;