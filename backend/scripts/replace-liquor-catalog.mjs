import mongoose from 'mongoose'
import { Product } from '../src/models/schemas/Product.js'
import { Group } from '../src/models/schemas/Group.js'
import { Settings } from '../src/models/schemas/Settings.js'

const groups = [
  { id: 'grp-whisky', name: 'Whisky', subcategories: [] },
  { id: 'grp-beer', name: 'Beer', subcategories: [] },
  { id: 'grp-rum', name: 'Rum', subcategories: [] },
  { id: 'grp-vodka', name: 'Vodka', subcategories: [] },
  { id: 'grp-wine', name: 'Wine', subcategories: [] },
  { id: 'grp-brandy', name: 'Brandy', subcategories: [] },
]

const images = {
  Whisky: 'https://images.unsplash.com/photo-1527281400683-1aae777175f8?w=200&h=200&fit=crop',
  Beer: 'https://images.unsplash.com/photo-1608270586620-248524c67de9?w=200&h=200&fit=crop',
  Rum: 'https://images.unsplash.com/photo-1514362545857-3bc16c4c7d1b?w=200&h=200&fit=crop',
  Vodka: 'https://images.unsplash.com/photo-1470337458703-46ad1756a187?w=200&h=200&fit=crop',
  Wine: 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=200&h=200&fit=crop',
  Brandy: 'https://images.unsplash.com/photo-1569529465841-dfecdab7503b?w=200&h=200&fit=crop',
}

const rows = [
  ['liq-1', '8906000001890', 'Royal Stag 180ml', 180, 'Whisky', 'grp-whisky', 48],
  ['liq-2', '8906000001980', 'Royal Stag 750ml', 980, 'Whisky', 'grp-whisky', 24],
  ['liq-3', '8906000001850', "McDowell's No.1 Whisky 750ml", 850, 'Whisky', 'grp-whisky', 30],
  ['liq-4', '8906000001450', 'Blenders Pride 750ml', 1450, 'Whisky', 'grp-whisky', 18],
  ['liq-5', '8906000001720', "Officer's Choice 750ml", 720, 'Whisky', 'grp-whisky', 36],
  ['liq-6', '8906000001350', 'Antiquity Blue 750ml', 1350, 'Whisky', 'grp-whisky', 16],
  ['liq-7', '8906000001750', '100 Pipers 750ml', 1750, 'Whisky', 'grp-whisky', 12],
  ['liq-8', '8906000002450', 'Johnnie Walker Red Label 750ml', 2450, 'Whisky', 'grp-whisky', 8],
  ['liq-9', '8906000001170', 'Kingfisher Strong 650ml', 170, 'Beer', 'grp-beer', 72],
  ['liq-10', '8906000001220', 'Budweiser Magnum 650ml', 220, 'Beer', 'grp-beer', 48],
  ['liq-11', '8906000001160', 'Tuborg Strong 650ml', 160, 'Beer', 'grp-beer', 60],
  ['liq-12', '8906000001230', 'Heineken 650ml', 230, 'Beer', 'grp-beer', 36],
  ['liq-13', '8906000001130', 'Haywards 5000 650ml', 130, 'Beer', 'grp-beer', 80],
  ['liq-14', '8906000002160', 'Old Monk 180ml', 160, 'Rum', 'grp-rum', 40],
  ['liq-15', '8906000002720', 'Old Monk 750ml', 720, 'Rum', 'grp-rum', 20],
  ['liq-16', '8906000002650', "McDowell's Rum 750ml", 650, 'Rum', 'grp-rum', 22],
  ['liq-17', '8906000003850', 'Magic Moments Vodka 750ml', 850, 'Vodka', 'grp-vodka', 20],
  ['liq-18', '8906000003350', 'Smirnoff Vodka 750ml', 1350, 'Vodka', 'grp-vodka', 14],
  ['liq-19', '8906000003200', 'Absolut Vodka 750ml', 2200, 'Vodka', 'grp-vodka', 8],
  ['liq-20', '8906000004850', 'Sula Satori Merlot 750ml', 850, 'Wine', 'grp-wine', 12],
  ['liq-21', '8906000004750', 'Sula Chenin Blanc 750ml', 750, 'Wine', 'grp-wine', 12],
  ['liq-22', '8906000005150', "McDowell's Brandy 180ml", 150, 'Brandy', 'grp-brandy', 36],
  ['liq-23', '8906000005780', 'Mansion House Brandy 750ml', 780, 'Brandy', 'grp-brandy', 18],
]

const products = rows.map(([id, barcode, name, price, category, groupId, stock]) => ({
  id,
  barcode,
  name,
  hsn: '',
  fssai: '',
  gst: 0,
  groupId,
  subcategoryId: '',
  category,
  discount: 0,
  price,
  mrp: price,
  stock,
  image: images[category],
  batches: [],
}))

const uri = process.env.MONGODB_URI
if (!uri) {
  console.error('MONGODB_URI is not set')
  process.exit(1)
}

await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 })
const removedProducts = await Product.deleteMany({})
const removedGroups = await Group.deleteMany({})
await Group.insertMany(groups)
await Product.insertMany(products)
await Settings.updateOne(
  { singletonKey: 'default' },
  { $set: { storeName: 'MRP Outlet' } },
  { upsert: true }
)
const productCount = await Product.countDocuments()
const groupCount = await Group.countDocuments()
console.log(`Removed ${removedProducts.deletedCount} products and ${removedGroups.deletedCount} categories.`)
console.log(`Database now has ${productCount} liquor products in ${groupCount} categories.`)
await mongoose.disconnect()
