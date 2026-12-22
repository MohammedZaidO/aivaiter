"use client";

import { useState } from "react";
import { Search, Plus, Edit, Trash2, Save, X, Image as ImageIcon, ChefHat, DollarSign, Tag, Package } from "lucide-react";
import { motion } from "framer-motion";
import DemoBadge from "@/components/shared/DemoBadge";

interface MenuItem {
  id: string;
  name: string;
  category: string;
  price: string;
  numericPrice: number;
  description: string;
  ingredients: string[];
  isVeg: boolean;
  isNonVeg: boolean;
  image?: string;
  preparationTime?: string;
  allergens?: string[];
}

export default function DashboardMenu() {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isEditing, setIsEditing] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  
  const [menuItems, setMenuItems] = useState<MenuItem[]>([
    { id: "sig_1", name: "Royal Biryani", category: "Signature Dishes", price: "AED 85", numericPrice: 85, description: "Long-grain basmati rice cooked with succulent lamb and hand-picked royal spices.", ingredients: ["Basmati Rice", "Lamb", "Saffron", "Cardamom", "Cinnamon", "Cloves"], isNonVeg: true, isVeg: false, preparationTime: "45 mins", allergens: ["Dairy"] },
    { id: "sig_2", name: "Saffron Butter Chicken", category: "Signature Dishes", price: "AED 75", numericPrice: 75, description: "Charcoal-grilled chicken tossed in a rich, creamy tomato gravy with a hint of Kesar.", ingredients: ["Chicken Breast", "Butter", "Tomato", "Cream", "Saffron", "Ginger", "Garlic"], isNonVeg: true, isVeg: false, preparationTime: "35 mins", allergens: ["Dairy", "Gluten"] },
    { id: "str_1", name: "Galouti Kebab", category: "Starters", price: "AED 65", numericPrice: 65, description: "Melt-in-your-mouth spiced lamb patties served on a mini Ulte Tawa Paratha.", ingredients: ["Minced Lamb", "Papaya", "Ginger", "Garlic", "Green Cardamom", "Rose Water"], isNonVeg: true, isVeg: false, preparationTime: "25 mins", allergens: [] },
    { id: "str_2", name: "Murg Malai Tikka", category: "Starters", price: "AED 65", numericPrice: 65, description: "Chicken breast marinated in cream, cheese, and ginger, grilled to perfection.", ingredients: ["Chicken Breast", "Cream", "Cheese", "Ginger", "Garlic", "Lemon"], isNonVeg: true, isVeg: false, preparationTime: "30 mins", allergens: ["Dairy"] },
    { id: "str_3", name: "Paneer Pakeezah Tikka", category: "Starters", price: "AED 55", numericPrice: 55, description: "Stuffed cottage cheese cubes marinated in yellow chili and yogurt.", ingredients: ["Paneer", "Yogurt", "Yellow Chili", "Coriander", "Ginger"], isVeg: true, isNonVeg: false, preparationTime: "25 mins", allergens: ["Dairy"] },
    { id: "des_1", name: "Shahi Tukda", category: "Desserts", price: "AED 35", numericPrice: 35, description: "Crispy bread pudding soaked in saffron-infused milk and topped with nuts.", ingredients: ["Bread", "Milk", "Saffron", "Sugar", "Nuts", "Ghee"], isVeg: true, isNonVeg: false, preparationTime: "20 mins", allergens: ["Dairy", "Gluten", "Nuts"] },
    { id: "des_2", name: "Kesari Phirni", category: "Desserts", price: "AED 30", numericPrice: 30, description: "Slow-cooked rice pudding with cardamom and saffron.", ingredients: ["Rice", "Milk", "Saffron", "Cardamom", "Sugar"], isVeg: true, isNonVeg: false, preparationTime: "15 mins", allergens: ["Dairy"] },
    { id: "mc_1", name: "Dal Saffron", category: "Main Course", price: "AED 50", numericPrice: 50, description: "Signature black lentils slow-cooked overnight with cream and butter.", ingredients: ["Black Lentils", "Cream", "Butter", "Tomato", "Ginger", "Garlic"], isVeg: true, isNonVeg: false, preparationTime: "40 mins", allergens: ["Dairy"] },
    { id: "mc_2", name: "Paneer Lababdar", category: "Main Course", price: "AED 60", numericPrice: 60, description: "Soft cottage cheese in a rich tomato and onion gravy with ginger juliennes.", ingredients: ["Paneer", "Tomato", "Onion", "Cream", "Ginger", "Cashews"], isVeg: true, isNonVeg: false, preparationTime: "30 mins", allergens: ["Dairy", "Nuts"] },
    { id: "mc_3", name: "Chicken Tikka Masala", category: "Main Course", price: "AED 70", numericPrice: 70, description: "Classic tandoori chicken chunks in a spicy tomato-onion base.", ingredients: ["Chicken", "Tomato", "Onion", "Cream", "Yogurt", "Spices"], isNonVeg: true, isVeg: false, preparationTime: "35 mins", allergens: ["Dairy"] },
    { id: "mc_4", name: "Rogan Josh", category: "Main Course", price: "AED 80", numericPrice: 80, description: "Classic Kashmiri lamb curry cooked in a traditional flavored yogurt base.", ingredients: ["Lamb", "Yogurt", "Kashmiri Chili", "Fennel", "Ginger", "Garlic"], isNonVeg: true, isVeg: false, preparationTime: "45 mins", allergens: ["Dairy"] },
    { id: "bir_1", name: "Royal Biryani", category: "Biryani & Rice", price: "AED 85", numericPrice: 85, description: "Long-grain basmati rice cooked with succulent lamb and hand-picked royal spices.", ingredients: ["Basmati Rice", "Lamb", "Saffron", "Whole Spices", "Fried Onions"], isNonVeg: true, isVeg: false, preparationTime: "45 mins", allergens: [] },
    { id: "bir_2", name: "Dum Murg Biryani", category: "Biryani & Rice", price: "AED 75", numericPrice: 75, description: "Fragrant saffron rice layered with marinated chicken and fried onions.", ingredients: ["Basmati Rice", "Chicken", "Saffron", "Yogurt", "Fried Onions"], isNonVeg: true, isVeg: false, preparationTime: "40 mins", allergens: ["Dairy"] },
    { id: "bir_3", name: "Subz Tarkari Biryani", category: "Biryani & Rice", price: "AED 65", numericPrice: 65, description: "Assorted vegetables cooked with aromatic rice in a slow-dum style.", ingredients: ["Basmati Rice", "Mixed Vegetables", "Whole Spices", "Yogurt"], isVeg: true, isNonVeg: false, preparationTime: "35 mins", allergens: ["Dairy"] },
    { id: "bev_1", name: "Saffron Lassi", category: "Beverages", price: "AED 25", numericPrice: 25, description: "Thick yogurt shake infused with royal saffron and dry fruits.", ingredients: ["Yogurt", "Saffron", "Sugar", "Dry Fruits"], isVeg: true, isNonVeg: false, preparationTime: "5 mins", allergens: ["Dairy", "Nuts"] },
    { id: "bev_2", name: "Karak Chai", category: "Beverages", price: "AED 12", numericPrice: 12, description: "Authentic Emirati spiced tea brewed with ginger and cardamom.", ingredients: ["Tea Leaves", "Milk", "Sugar", "Cardamom", "Ginger"], isVeg: true, isNonVeg: false, preparationTime: "5 mins", allergens: ["Dairy"] },
    { id: "bev_3", name: "Fresh Lime Soda", category: "Beverages", price: "AED 18", numericPrice: 18, description: "Refreshing sweet or salty lime soda with mint.", ingredients: ["Lime", "Soda", "Mint", "Sugar", "Salt"], isVeg: true, isNonVeg: false, preparationTime: "3 mins", allergens: [] },
  ]);

  const categories = ["all", ...new Set(menuItems.map(item => item.category))];

  const filteredItems = menuItems.filter(item => {
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         item.ingredients.some(ing => ing.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCategory = selectedCategory === "all" || item.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleEdit = (item: MenuItem) => {
    setEditingItem(item);
    setIsEditing(true);
  };

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to delete this item?")) {
      setMenuItems(items => items.filter(item => item.id !== id));
    }
  };

  const handleSave = (item: MenuItem) => {
    if (editingItem) {
      setMenuItems(items => items.map(i => i.id === item.id ? item : i));
    } else {
      setMenuItems(items => [...items, { ...item, id: `new_${Date.now()}` }]);
    }
    setIsEditing(false);
    setEditingItem(null);
  };

  const handleAddNew = () => {
    setEditingItem({
      id: "",
      name: "",
      category: "Signature Dishes",
      price: "AED 0",
      numericPrice: 0,
      description: "",
      ingredients: [],
      isVeg: false,
      isNonVeg: false,
      preparationTime: "15 mins",
      allergens: []
    });
    setIsEditing(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[var(--foreground)]">Menu Management</h1>
            <p className="text-[var(--foreground-secondary)]">Add, edit, and manage your restaurant menu</p>
          </div>
          <DemoBadge size="sm" />
        </div>
        <button onClick={handleAddNew} className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium flex items-center gap-2">
          <Plus className="w-4 h-4" />
          Add New Item
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[var(--glass-bg)] backdrop-blur-xl p-4 rounded-xl border border-[var(--glass-border)] shadow-lg hover:shadow-xl transition-shadow">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--surface-high)] flex items-center justify-center">
              <Package className="w-5 h-5 text-[var(--primary)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--foreground)]">{menuItems.length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Total Items</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--glass-bg)] backdrop-blur-xl p-4 rounded-xl border border-[var(--glass-border)] shadow-lg hover:shadow-xl transition-shadow">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-400/10 flex items-center justify-center">
              <ChefHat className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-emerald-400">{menuItems.filter(i => i.isVeg).length}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Vegetarian</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--glass-bg)] backdrop-blur-xl p-4 rounded-xl border border-[var(--glass-border)] shadow-lg hover:shadow-xl transition-shadow">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/10 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-400">AED {menuItems.reduce((sum, i) => sum + i.numericPrice, 0)}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Total Value</div>
            </div>
          </div>
        </div>
        <div className="bg-[var(--glass-bg)] backdrop-blur-xl p-4 rounded-xl border border-[var(--glass-border)] shadow-lg hover:shadow-xl transition-shadow">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[var(--accent)]/10 flex items-center justify-center">
              <Tag className="w-5 h-5 text-[var(--accent)]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[var(--accent)]">{categories.length - 1}</div>
              <div className="text-sm text-[var(--foreground-secondary)]">Categories</div>
            </div>
          </div>
        </div>
      </div>

      {/* Search and Filter */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-[var(--foreground-secondary)]" />
          <input
            type="text"
            placeholder="Search menu items, ingredients..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--foreground)] placeholder:text-[var(--foreground-secondary)] focus:border-[var(--primary)] focus:outline-none"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-lg font-medium capitalize transition-colors ${
                selectedCategory === cat
                  ? "bg-[var(--primary)] text-white"
                  : "bg-[var(--surface)] border border-[var(--border)] text-[var(--foreground-secondary)] hover:text-[var(--foreground)]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredItems.map((item, i) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.05 }}
            className="bg-[var(--glass-bg)] backdrop-blur-xl rounded-xl border border-[var(--glass-border)] overflow-hidden hover:border-[var(--primary)]/50 shadow-lg hover:shadow-xl hover:shadow-[var(--primary)]/10 transition-all group hover:-translate-y-1"
          >
            <div className="p-5">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {item.isVeg && <div className="w-4 h-4 border-2 border-emerald-400 flex items-center justify-center"><div className="w-2 h-2 bg-emerald-400 rounded-full" /></div>}
                    {item.isNonVeg && <div className="w-4 h-4 border-2 border-red-400 flex items-center justify-center"><div className="w-2 h-2 bg-red-400 rounded-full" /></div>}
                    <h3 className="font-semibold text-[var(--foreground)]">{item.name}</h3>
                  </div>
                  <p className="text-xs text-[var(--foreground-secondary)]">{item.category}</p>
                </div>
                <span className="text-lg font-bold text-[var(--primary)]">{item.price}</span>
              </div>
              
              <p className="text-sm text-[var(--foreground-secondary)] mb-3 line-clamp-2">{item.description}</p>
              
              <div className="mb-3">
                <p className="text-xs text-[var(--foreground-secondary)] mb-1">Ingredients:</p>
                <div className="flex flex-wrap gap-1">
                  {item.ingredients.slice(0, 4).map((ing, idx) => (
                    <span key={idx} className="text-xs px-2 py-0.5 bg-[var(--surface-low)] rounded-full text-[var(--foreground-secondary)]">{ing}</span>
                  ))}
                  {item.ingredients.length > 4 && <span className="text-xs px-2 py-0.5 bg-[var(--surface-low)] rounded-full text-[var(--foreground-secondary)]">+{item.ingredients.length - 4}</span>}
                </div>
              </div>

              {item.preparationTime && (
                <div className="flex items-center gap-1 text-xs text-[var(--foreground-secondary)] mb-3">
                  <ChefHat className="w-3 h-3" />
                  <span>{item.preparationTime}</span>
                </div>
              )}

              {item.allergens && item.allergens.length > 0 && (
                <div className="flex items-center gap-1 text-xs text-amber-400 mb-3">
                  <span className="font-medium">Allergens:</span>
                  <span>{item.allergens.join(", ")}</span>
                </div>
              )}
            </div>
            
            <div className="px-5 py-3 bg-[var(--surface-low)] border-t border-[var(--border)] flex gap-2">
              <button onClick={() => handleEdit(item)} className="flex-1 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors text-sm font-medium flex items-center justify-center gap-1">
                <Edit className="w-3 h-3" />
                Edit
              </button>
              <button onClick={() => handleDelete(item.id)} className="px-3 py-2 bg-red-400/10 text-red-400 rounded-lg hover:bg-red-400/20 transition-colors">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Edit/Add Modal */}
      {isEditing && editingItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[var(--surface)] rounded-2xl border border-[var(--border)] w-full max-w-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="p-6 border-b border-[var(--border)] flex items-center justify-between">
              <h2 className="text-xl font-bold text-[var(--foreground)]">{editingItem.id ? "Edit Menu Item" : "Add New Menu Item"}</h2>
              <button onClick={() => setIsEditing(false)} className="p-2 hover:bg-[var(--surface-low)] rounded-lg transition-colors">
                <X className="w-5 h-5 text-[var(--foreground-secondary)]" />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Item Name</label>
                <input
                  type="text"
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Category</label>
                <select
                  value={editingItem.category}
                  onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                  className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                >
                  {categories.filter(c => c !== "all").map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Price (AED)</label>
                  <input
                    type="number"
                    value={editingItem.numericPrice}
                    onChange={(e) => setEditingItem({ ...editingItem, numericPrice: parseFloat(e.target.value) || 0, price: `AED ${e.target.value}` })}
                    className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Preparation Time</label>
                  <input
                    type="text"
                    value={editingItem.preparationTime || ""}
                    onChange={(e) => setEditingItem({ ...editingItem, preparationTime: e.target.value })}
                    className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                  />
                </div>
              </div>
              
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Description</label>
                <textarea
                  value={editingItem.description}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  rows={3}
                  className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none resize-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Ingredients (comma separated)</label>
                <input
                  type="text"
                  value={editingItem.ingredients.join(", ")}
                  onChange={(e) => setEditingItem({ ...editingItem, ingredients: e.target.value.split(",").map(i => i.trim()).filter(i => i) })}
                  className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-[var(--foreground)] mb-2">Allergens (comma separated)</label>
                <input
                  type="text"
                  value={editingItem.allergens?.join(", ") || ""}
                  onChange={(e) => setEditingItem({ ...editingItem, allergens: e.target.value.split(",").map(i => i.trim()).filter(i => i) })}
                  className="w-full px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] rounded-lg text-[var(--foreground)] focus:border-[var(--primary)] focus:outline-none"
                />
              </div>
              
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.isVeg}
                    onChange={(e) => setEditingItem({ ...editingItem, isVeg: e.target.checked, isNonVeg: !e.target.checked })}
                    className="w-4 h-4 rounded border-[var(--border)]"
                  />
                  <span className="text-sm text-[var(--foreground)]">Vegetarian</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingItem.isNonVeg}
                    onChange={(e) => setEditingItem({ ...editingItem, isNonVeg: e.target.checked, isVeg: !e.target.checked })}
                    className="w-4 h-4 rounded border-[var(--border)]"
                  />
                  <span className="text-sm text-[var(--foreground)]">Non-Vegetarian</span>
                </label>
              </div>
            </div>
            
            <div className="p-6 border-t border-[var(--border)] flex gap-3 justify-end">
              <button onClick={() => setIsEditing(false)} className="px-4 py-2 bg-[var(--surface-low)] border border-[var(--border)] text-[var(--foreground)] rounded-lg hover:border-[var(--primary)]/50 transition-colors">
                Cancel
              </button>
              <button onClick={() => handleSave(editingItem)} className="px-4 py-2 bg-[var(--primary)] text-white rounded-lg hover:bg-[var(--primary-dark)] transition-colors font-medium flex items-center gap-2">
                <Save className="w-4 h-4" />
                Save Item
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
