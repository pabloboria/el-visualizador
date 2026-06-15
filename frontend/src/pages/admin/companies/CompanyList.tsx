import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { companiesApi } from '@/api/apiClient'
import type { Company } from '@/types'
import { Header } from '@/components/layout/Header'
import { Button } from '@/components/ui/Button'
import { formatCurrency } from '@/utils/format'
import { useToast } from '@/components/ui/ToastContext'

export default function CompanyList() {
  const navigate = useNavigate()
  const { toast } = useToast()
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    companiesApi.list()
      .then(({ data }) => setCompanies(data))
      .catch(() => toast('Error al cargar la lista de empresas. Recarga la página.', 'error'))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <Header
        title="Empresas"
        subtitle="Clientes registrados en la plataforma"
        actions={
          <Link to="/admin/companies/new">
            <Button>+ Nueva empresa</Button>
          </Link>
        }
      />
      <div className="p-8">
        {loading ? (
          <div className="text-center py-16 text-slate-400">Cargando...</div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left px-5 py-3 font-semibold text-slate-600">Empresa</th>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600">Sector</th>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600">Empleados</th>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600">Facturación</th>
                  <th className="text-left px-5 py-3 font-semibold text-slate-600">Contacto</th>
                </tr>
              </thead>
              <tbody>
                {companies.map((c, i) => (
                  <motion.tr
                    key={c.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.03 }}
                    onClick={() => navigate(`/admin/companies/${c.id}`)}
                    className="border-b border-slate-50 hover:bg-slate-50/50 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5 font-medium text-[#1E293B]">{c.name}</td>
                    <td className="px-5 py-3.5 text-slate-500">{c.sector ?? '—'}</td>
                    <td className="px-5 py-3.5 text-slate-500">{c.employees_count ?? '—'}</td>
                    <td className="px-5 py-3.5 text-slate-500">{c.annual_revenue ? formatCurrency(c.annual_revenue) : '—'}</td>
                    <td className="px-5 py-3.5 text-slate-500">
                      {c.contact_name && <span className="block">{c.contact_name}</span>}
                      {c.contact_email && <span className="text-xs">{c.contact_email}</span>}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
            {companies.length === 0 && (
              <div className="text-center py-12 text-slate-400">
                No hay empresas registradas aún
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
