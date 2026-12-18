import { HiOutlineUpload } from 'react-icons/hi'
import PageHeader from '../components/common/PageHeader'
import { ProductImportPanel } from '../components/products/ProductImportDialog'

export default function BulkUploadPage() {
  return (
    <div className="h-full max-h-full flex flex-col min-h-0 overflow-auto gap-4 sm:gap-6">
      <PageHeader
        icon={HiOutlineUpload}
        iconClassName="from-amber-500 to-orange-600 shadow-amber-600/25"
        title="Bulk upload"
        description="Import many products at once from an Excel or CSV file. New categories and subcategories are created automatically, and barcodes that already exist are skipped."
      />
      <div className="max-w-2xl">
        <ProductImportPanel embedded />
      </div>
    </div>
  )
}
