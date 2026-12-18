import { useRef, useState } from 'react'
import { HiOutlineDownload, HiOutlineUpload } from 'react-icons/hi'
import Card from '../common/Card'
import Button from '../common/Button'
import { useStore } from '../../context/StoreContext'
import { useToast } from '../../context/ToastContext'
import { downloadProductTemplate, parseProductFile } from '../../utils/importProducts'

export function ProductImportPanel({ onClose, embedded = false }) {
  const fileRef = useRef(null)
  const { importProducts } = useStore()
  const { showToast } = useToast()
  const [fileName, setFileName] = useState('')
  const [preview, setPreview] = useState(null)
  const [reading, setReading] = useState(false)
  const [importing, setImporting] = useState(false)
  const [result, setResult] = useState(null)

  const handleFile = async (file) => {
    if (!file) return
    setReading(true)
    setResult(null)
    setFileName(file.name)
    try {
      const parsed = await parseProductFile(file)
      setPreview(parsed)
      if (!parsed.products.length && !parsed.errors.length) {
        showToast('That file has no product rows', 'error')
      }
    } catch (err) {
      setPreview(null)
      showToast(err.message || 'Could not read this file', 'error')
    } finally {
      setReading(false)
    }
  }

  const handleImport = async () => {
    if (!preview?.products.length) return
    setImporting(true)
    try {
      const response = await importProducts(preview.products)
      setResult(response)
      const created = response.created || 0
      const skipped = response.skipped?.length || 0
      if (created) {
        showToast(
          `Imported ${created} product${created === 1 ? '' : 's'}${skipped ? `. Skipped ${skipped}` : ''}`
        )
      } else {
        showToast(skipped ? 'No new products. Those barcodes already exist.' : 'Nothing was imported', 'error')
      }
    } catch (err) {
      showToast(err.message || 'Import failed', 'error')
    } finally {
      setImporting(false)
    }
  }

  const readyCount = preview?.products.length || 0
  const previewLimit = embedded ? 12 : 5

  const panel = (
      <Card className={`p-5 sm:p-6 w-full ${embedded ? '' : 'max-w-lg shadow-2xl max-h-[90vh] overflow-y-auto'}`}>
        {!embedded && (
          <>
            <h3 id="import-dialog-title" className="text-lg font-bold text-slate-900">
              Bulk upload products
            </h3>
            <p className="text-sm text-slate-500 mt-1 leading-relaxed">
              Upload an Excel or CSV file. New categories and subcategories are created automatically. Existing barcodes are skipped.
            </p>
          </>
        )}

        <div className={`${embedded ? '' : 'mt-4'} flex flex-wrap gap-2`}>
          <Button variant="outline" onClick={downloadProductTemplate} className="!py-2">
            <HiOutlineDownload className="w-4 h-4" />
            Download template
          </Button>
          <Button
            variant="secondary"
            onClick={() => fileRef.current?.click()}
            loading={reading}
            className="!py-2"
          >
            <HiOutlineUpload className="w-4 h-4" />
            Choose file
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              handleFile(file)
            }}
          />
        </div>

        {fileName ? (
          <p className="text-xs text-slate-500 mt-3">
            File: <span className="font-semibold text-slate-700">{fileName}</span>
          </p>
        ) : (
          <p className="text-xs text-slate-400 mt-3">
            Columns: Barcode, Name, Category, Subcategory, HSN, Price, Stock, Discount, GST. Barcode can be left blank.
          </p>
        )}

        {preview && (
          <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm space-y-2">
            <p className="font-semibold text-slate-800">
              {readyCount} ready to import
              {preview.errors.length ? ` · ${preview.errors.length} row${preview.errors.length === 1 ? '' : 's'} skipped` : ''}
            </p>
            {preview.products.slice(0, previewLimit).map((product) => (
              <p key={`${product.row}-${product.barcode || product.name}`} className="text-slate-600">
                Row {product.row}: {product.name}
                {product.group ? ` · ${product.group}` : ''}
                {product.barcode ? ` · ${product.barcode}` : ' · barcode will be generated'}
              </p>
            ))}
            {preview.products.length > previewLimit ? (
              <p className="text-xs text-slate-400">and {preview.products.length - previewLimit} more</p>
            ) : null}
            {preview.errors.slice(0, 6).map((error) => (
              <p key={error} className="text-red-600 text-xs">
                {error}
              </p>
            ))}
          </div>
        )}

        {result && (
          <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm space-y-1">
            <p className="font-semibold text-emerald-900">
              Imported {result.created || 0}
              {result.skipped?.length ? ` · skipped ${result.skipped.length}` : ''}
            </p>
            {(result.skipped || []).slice(0, 5).map((item) => (
              <p key={`${item.row}-${item.barcode}`} className="text-xs text-emerald-800">
                Row {item.row}: {item.name} — {item.reason}
              </p>
            ))}
            {(result.errors || []).slice(0, 5).map((item, index) => (
              <p key={`${item.row || index}-${item.message}`} className="text-xs text-red-700">
                {item.row ? `Row ${item.row}: ` : ''}
                {item.message}
              </p>
            ))}
          </div>
        )}

        <div className="flex gap-2 justify-end mt-5">
          {embedded ? (
            <Button
              variant="outline"
              onClick={() => {
                setFileName('')
                setPreview(null)
                setResult(null)
              }}
              disabled={importing || (!fileName && !preview && !result)}
            >
              Clear
            </Button>
          ) : (
            <Button variant="outline" onClick={onClose} disabled={importing}>
              {result ? 'Close' : 'Cancel'}
            </Button>
          )}
          <Button onClick={handleImport} loading={importing} disabled={!readyCount || importing}>
            {readyCount ? `Import ${readyCount} product${readyCount === 1 ? '' : 's'}` : 'Import products'}
          </Button>
        </div>
      </Card>
  )

  if (embedded) return panel

  return (
    <div
      className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-dialog-title"
    >
      {panel}
    </div>
  )
}

export default function ProductImportDialog({ onClose }) {
  return <ProductImportPanel onClose={onClose} />
}
