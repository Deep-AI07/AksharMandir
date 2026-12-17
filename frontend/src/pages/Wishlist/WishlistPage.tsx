import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { getProductImageUrl, handleImageError } from '../../utils/imageUtils';
import { Heart, ShoppingBag, Trash2, Home, ChevronRight, ArrowRight, Eye } from 'lucide-react';

export const WishlistPage: React.FC = () => {
  const {
    products,
    wishlist,
    toggleWishlist,
    addToCart,
    formatPrice,
    setQuickViewProduct,
  } = useApp();

  const navigate = useNavigate();
  const wishlistProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div id="wishlist-page" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#eae5e2]">
        <nav className="flex items-center gap-2 text-xs text-gray-500">
          <Link to="/" className="hover:text-[#570000] flex items-center gap-1">
            <Home className="w-3.5 h-3.5 text-gray-400" />
            <span>Home</span>
          </Link>
          <ChevronRight className="w-3 h-3 text-gray-400" />
          <span className="text-[#570000] font-bold">Saved Wishlist</span>
        </nav>

        <Link
          to="/mandirs"
          className="text-xs font-bold text-[#570000] hover:underline flex items-center gap-1 self-start sm:self-auto"
        >
          <span>Explore More Mandirs</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <span className="text-xs uppercase tracking-[0.2em] font-bold text-[#7b581e]">
            Your Saved Selection
          </span>
          <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#1f1c1b] mt-1">
            Saved Wishlist Mandirs ({wishlistProducts.length})
          </h1>
        </div>
      </div>

      {/* Empty State or Grid */}
      {wishlistProducts.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border border-[#eae5e2] shadow-xs space-y-4 px-4">
          <div className="w-16 h-16 rounded-full bg-[#570000]/10 text-[#570000] flex items-center justify-center mx-auto">
            <Heart className="w-8 h-8" />
          </div>
          <h2 className="text-xl font-serif font-bold text-[#1f1c1b]">Your Wishlist is Empty</h2>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Tap the heart icon on any handcrafted mandir to save it here for easy comparison or ordering later.
          </p>
          <Link
            to="/mandirs"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#570000] text-white hover:bg-[#800000] text-xs font-bold shadow-md transition-colors"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Explore Mandirs</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {wishlistProducts.map((p) => (
            <div
              key={p.id}
              className="group bg-white rounded-3xl overflow-hidden border border-[#eae5e2] shadow-xs hover:shadow-lg transition-all flex flex-col justify-between"
            >
              <div className="relative aspect-4/3 overflow-hidden bg-[#f6f3f2]">
                <img
                  src={getProductImageUrl(p, 0)}
                  alt={p.title}
                  onError={handleImageError}
                  onClick={() => navigate(`/product/${p.slug}`)}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 cursor-pointer"
                />

                <button
                  type="button"
                  onClick={() => toggleWishlist(p.id)}
                  className="absolute top-3 right-3 p-2 rounded-full bg-[#570000] text-white shadow-md hover:bg-red-700 transition-colors"
                  aria-label="Remove from wishlist"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setQuickViewProduct(p)}
                  className="absolute bottom-3 right-3 px-3 py-1.5 rounded-xl bg-white/90 backdrop-blur-md text-[#1f1c1b] text-xs font-semibold hover:bg-[#570000] hover:text-white shadow-sm transition-all flex items-center gap-1 opacity-0 group-hover:opacity-100"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Quick View</span>
                </button>
              </div>

              <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
                <div className="space-y-1">
                  <span className="text-[11px] text-gray-500">
                    {typeof p.category === 'object' ? p.category.name : p.material}
                  </span>
                  <h3
                    onClick={() => navigate(`/product/${p.slug}`)}
                    className="font-serif font-bold text-base text-[#1f1c1b] hover:text-[#570000] cursor-pointer line-clamp-1"
                  >
                    {p.title}
                  </h3>
                  <p className="text-xs text-gray-500 line-clamp-2">{p.shortDescription}</p>
                </div>

                <div className="space-y-3 pt-3 border-t border-[#eae5e2]">
                  <div className="flex items-baseline justify-between">
                    <div className="flex items-baseline gap-2">
                      <span className="text-lg font-serif font-bold text-[#570000]">
                        {formatPrice(p.price)}
                      </span>
                      {p.originalPrice && p.originalPrice > p.price && (
                        <span className="text-xs text-gray-400 line-through">
                          {formatPrice(p.originalPrice)}
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] font-semibold text-emerald-700">
                      {p.stockQuantity > 0 ? 'In Stock' : 'Out of Stock'}
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={p.stockQuantity <= 0}
                      onClick={() => addToCart(p, 1)}
                      className="flex-1 py-2.5 rounded-xl bg-[#570000] hover:bg-[#800000] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Add to Cart</span>
                    </button>
                    <Link
                      to={`/product/${p.slug}`}
                      className="px-3.5 py-2.5 rounded-xl border border-[#eae5e2] text-xs font-semibold text-gray-700 hover:border-[#570000] hover:text-[#570000] transition-colors"
                    >
                      Details
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
