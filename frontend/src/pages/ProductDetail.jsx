import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  ShoppingCart, ShieldCheck, Truck, RefreshCw, CheckCircle, Plus, Minus, 
  ArrowLeft, ChevronLeft, ChevronRight, MessageSquare, Clock, XCircle, Cpu, HardDrive, 
  Database, Monitor, Layers, Wrench, FileText, Check, Tag, Zap 
} from 'lucide-react';
import { useCartStore } from '../store/useCartStore';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import ProductDetailSkeleton from '../components/ProductDetailSkeleton';
import axiosClient from '../api/axiosClient';
import { generateWhatsAppOrderUrl } from '../utils/whatsappMessage';
import { trackWhatsAppClick } from '../utils/analytics';
import { triggerChristmasFirework } from '../utils/themes';
import {
  SITE_URL,
  setCanonicalAndMeta,
  truncateAtWord,
  setRobotsMeta,
  clearRobotsMeta,
  upsertJsonLd,
  removeJsonLd
} from '../utils/seo';

export default function ProductDetail() {
  const { slug } = useParams();
  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [zoomState, setZoomState] = useState({ active: false, x: 50, y: 50 });
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);

  const navigate = useNavigate();
  const thumbnailRefs = useRef([]);
  const addItem = useCartStore((state) => state.addItem);
  const closeCart = useCartStore((state) => state.closeCart);

  const handleGalleryMouseMove = (e) => {
    // Only enable hover zoom on devices with fine pointer (mouse) and never when hovering arrow buttons
    if (typeof window !== 'undefined' && !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return;
    }
    if (e.target.closest('button')) {
      setZoomState((prev) => (prev.active ? { ...prev, active: false } : prev));
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setZoomState({ active: true, x, y });
  };

  const handleGalleryMouseLeave = () => {
    setZoomState((prev) => (prev.active ? { ...prev, active: false } : prev));
  };

  // Auto-scroll active thumbnail into view smoothly
  useEffect(() => {
    if (thumbnailRefs.current[currentImageIndex]) {
      thumbnailRefs.current[currentImageIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center'
      });
    }
  }, [currentImageIndex]);

  useEffect(() => {
    setLoading(true);
    axiosClient.get(`/products/${slug}`)
      .then((res) => {
        if (res.data.success && res.data.product) {
          const loadedProduct = res.data.product;
          setProduct(loadedProduct);
          setRelatedProducts(res.data.relatedProducts || []);
          setCurrentImageIndex(0);
          setQuantity(1);

          const effectivePrice = Number(loadedProduct.offer_price || loadedProduct.price || 0);
          const isInternalItem =
            effectivePrice <= 0 ||
            /flete/i.test(loadedProduct.slug || '') ||
            /flete/i.test(loadedProduct.name || '');

          if (isInternalItem) {
            setRobotsMeta('noindex, nofollow');
          } else {
            clearRobotsMeta();
          }

          const rawDesc = String(loadedProduct.description || '').replace(/\s+/g, ' ').trim();
          const cleanName = String(loadedProduct.name || '').replace(/\s+/g, ' ').trim();
          const hasDistinctLongDesc =
            rawDesc.length > 40 && rawDesc.toLowerCase() !== cleanName.toLowerCase();

          const metaDescription = hasDistinctLongDesc
            ? truncateAtWord(rawDesc, 155)
            : truncateAtWord(
                `Compra ${cleanName} en SUPERLAPTOP Perú. Garantía oficial de 12 meses, boleta o factura y envío seguro a Lima y provincias.`,
                155
              );

          setCanonicalAndMeta({
            canonicalPath: `/product/${loadedProduct.slug || slug}`,
            title: `${cleanName} | SUPERLAPTOP`,
            description: metaDescription
          });
        } else {
          setRobotsMeta('noindex, nofollow');
        }
      })
      .catch((err) => {
        console.error(err);
        setRobotsMeta('noindex, nofollow');
      })
      .finally(() => setLoading(false));
  }, [slug]);

  // Compute ordered images list (Primary image first, then ordered by 'order' field)
  const imagesList = useMemo(() => {
    if (!product) return [];
    if (product.images && product.images.length > 0) {
      const validImages = product.images.filter((img) => img?.image_url && typeof img.image_url === 'string' && img.image_url.trim() !== '');
      if (validImages.length > 0) {
        return [...validImages].sort((a, b) => {
          if (a.is_primary && !b.is_primary) return -1;
          if (!a.is_primary && b.is_primary) return 1;
          return (a.order ?? 0) - (b.order ?? 0);
        });
      }
    }
    if (product.image_url && typeof product.image_url === 'string' && product.image_url.trim() !== '') {
      return [{ image_url: product.image_url, is_primary: true, order: 0 }];
    }
    return [];
  }, [product]);

  // Extract key technical specs dynamically for display
  const specsData = useMemo(() => {
    if (!product) return [];
    const specs = [];

    // 1. Processor
    let cpu = product.processor_family ? String(product.processor_family).replace(/[-\s]+$/, '').trim() : '';
    if (!cpu || /[-]$/.test(String(product.processor_family || '').trim())) {
      const match = product.name.match(
        /\b(intel\s*core\s*(?:ultra\s*[3579](?:\s*[-\s]?\d{3,5}[a-z]{0,3})?|i[3579](?:\s*[-\s]?\d{3,5}[a-z]{0,3})?|[3579](?:\s*[-\s]\d{3,5}[a-z]{0,3}))|amd\s*ryzen\s*[3579](?:\s*[-\s]?\d{4}[a-z]{0,3})?|ryzen\s*[3579](?:\s*[-\s]?\d{4}[a-z]{0,3})?|athlon(?:\s+\w+)?|pentium(?:\s+\w+)?|celeron(?:\s+\w+)?)\b/i
      );
      if (match) {
        cpu = match[0].replace(/\s+/g, ' ').replace(/[-\s]+$/, '').trim().toUpperCase();
      }
    }
    if (cpu) specs.push({ key: 'Procesador', val: cpu, icon: Cpu, highlight: true });

    // 2. RAM
    let ram = product.ram_gb ? `${product.ram_gb} GB` : null;
    if (!ram) {
      const match = product.name.match(/\b(\d{1,2}\s*gb)\s*(ddr[45]|ram)?\b/i);
      if (match) ram = match[0].toUpperCase();
    }
    if (ram) specs.push({ key: 'Memoria RAM', val: ram, icon: HardDrive, highlight: true });

    // 3. Storage
    let storage = null;
    if (product.storage_gb) {
      const cap = product.storage_gb >= 1024 ? `${product.storage_gb / 1024} TB` : `${product.storage_gb} GB`;
      storage = `${cap} ${product.storage_type || 'SSD'}`;
    } else {
      const match = product.name.match(/\b(\d{3,4}\s*gb|\d\s*tb)\s*(ssd|hdd|nvme|m\.2)?\b/i);
      if (match) storage = match[0].toUpperCase();
    }
    if (storage) specs.push({ key: 'Almacenamiento', val: storage, icon: Database, highlight: true });

    // 4. Screen Size / Display
    let screen = product.screen_size ? `${product.screen_size}"` : null;
    if (!screen) {
      const match = product.name.match(/\b(13\.\d"|14"|15\.6"|16"|17\.3"|fhd|wuxga|qhd|uhd|144hz|165hz)\b/i);
      if (match) screen = match[0].toUpperCase();
    }
    if (screen) specs.push({ key: 'Pantalla', val: screen, icon: Monitor, highlight: true });

    // 5. GPU / Graphics
    const gpuMatch = product.name.match(/\b(nvidia\s*geforce\s*rtx\s*\d{4}[^\s]*|rtx\s*\d{4}[^\s]*|gtx\s*\d{4}|intel\s*graphics|intel\s*iris|radeon[^\s]*)\b/i);
    if (gpuMatch) {
      specs.push({ key: 'Gráficos (GPU)', val: gpuMatch[0].toUpperCase(), icon: Wrench, highlight: false });
    }

    // General product info
    if (product.brand?.name) specs.push({ key: 'Marca', val: product.brand.name, icon: Layers, highlight: false });
    if (product.sku) specs.push({ key: 'SKU / Código', val: product.sku, icon: Layers, highlight: false });
    if (product.category?.name) specs.push({ key: 'Categoría', val: product.category.name, icon: Layers, highlight: false });
    specs.push({ key: 'Garantía Directa', val: '12 meses', icon: ShieldCheck, highlight: false });
    specs.push({ key: 'Estado del Producto', val: 'Nuevo / 100% Original Sellado', icon: CheckCircle, highlight: false });

    // Parse and expand ALL attributes from technical_specs (specs_map, atributos array, or plain object)
    if (product.technical_specs) {
      let rawMap = {};

      if (typeof product.technical_specs === 'string') {
        try {
          const parsed = JSON.parse(product.technical_specs);
          rawMap = parsed.specs_map || parsed;
          if (Array.isArray(parsed.atributos)) {
            parsed.atributos.forEach((item) => {
              if (item && item.nombre && item.valor) {
                rawMap[item.nombre.trim()] = String(item.valor).trim();
              }
            });
          }
        } catch (e) {
          console.warn('Could not parse technical_specs string:', e);
        }
      } else if (typeof product.technical_specs === 'object') {
        if (product.technical_specs.specs_map && typeof product.technical_specs.specs_map === 'object') {
          rawMap = { ...product.technical_specs.specs_map };
        } else {
          rawMap = { ...product.technical_specs };
        }

        // Check if there is an 'atributos' array [{ nombre, valor }]
        if (Array.isArray(product.technical_specs.atributos)) {
          product.technical_specs.atributos.forEach((item) => {
            if (item && item.nombre && item.valor) {
              rawMap[item.nombre.trim()] = String(item.valor).trim();
            }
          });
        }
      }

      // Append all raw attributes to the specs table (filtering non-display metadata keys)
      Object.entries(rawMap).forEach(([key, val]) => {
        if (
          val &&
          typeof val === 'string' &&
          key !== 'specs_map' &&
          key !== 'atributos' &&
          key !== 'needs_review' &&
          key !== 'full_name' &&
          !specs.some((s) => s.key.toLowerCase() === key.toLowerCase())
        ) {
          specs.push({
            key: key.charAt(0).toUpperCase() + key.slice(1),
            val: val,
            icon: Layers,
            highlight: false
          });
        }
      });
    }

    return specs;
  }, [product]);

  // Compose rich 60-90 word product description for SEO & shoppers when ERP description is absent/short
  const productDescriptionText = useMemo(() => {
    if (!product) return '';
    const rawDesc = String(product.description || '').replace(/\s+/g, ' ').trim();
    const cleanName = String(product.name || '').replace(/\s+/g, ' ').trim();
    if (rawDesc.length >= 260 && rawDesc.toLowerCase() !== cleanName.toLowerCase()) {
      return rawDesc;
    }

    const findSpec = (label) => specsData.find((s) => s.key === label)?.val;
    const cpu = findSpec('Procesador');
    const ram = findSpec('Memoria RAM');
    const storage = findSpec('Almacenamiento');
    const screen = findSpec('Pantalla');
    const gpu = findSpec('Gráficos (GPU)');

    const parts = [];
    const brandPrefix = product.brand?.name && !cleanName.toUpperCase().includes(product.brand.name.toUpperCase())
      ? `${product.brand.name} `
      : '';
    const catLabel = product.category?.name ? ` de la categoría ${product.category.name}` : '';
    parts.push(`Descubre ${brandPrefix}${cleanName}${catLabel}, un equipo nuevo y 100% original disponible en superlaptop.pe.`);

    const techDetails = [];
    if (cpu) techDetails.push(`procesador ${cpu}`);
    if (ram) techDetails.push(`memoria ${ram}`);
    if (storage) techDetails.push(`almacenamiento ${storage}`);
    if (gpu) techDetails.push(`gráficos ${gpu}`);
    if (screen) techDetails.push(`pantalla ${screen}`);

    if (techDetails.length > 0) {
      parts.push(`Ofrece un rendimiento sólido gracias a su configuración con ${techDetails.join(', ')}, ideal para trabajo, estudio o entretenimiento exigente.`);
    } else {
      parts.push(`Diseñado para ofrecer confiabilidad, durabilidad y alto desempeño en tareas diarias, profesionales o de entretenimiento.`);
    }

    parts.push('Compra con total seguridad en SUPERLAPTOP Perú con garantía oficial de 12 meses, emisión de boleta o factura electrónica y envío rápido a Lima y provincias.');
    return parts.join(' ');
  }, [product, specsData]);

  // Inject dynamic Product + BreadcrumbList JSON-LD (keeps stock=0 indexable as OutOfStock)
  useEffect(() => {
    if (!product) {
      removeJsonLd('ld-product');
      removeJsonLd('ld-breadcrumb');
      return;
    }

    const productUrl = `${SITE_URL}/product/${product.slug || slug}`;
    const effectivePrice = Number(
      product.offer_price && Number(product.offer_price) > 0 ? product.offer_price : product.price
    ) || 0;
    const imageUrls = imagesList.map((img) => img.image_url).filter(Boolean);
    const availability = Number(product.stock) > 0
      ? 'https://schema.org/InStock'
      : 'https://schema.org/OutOfStock';

    const productSchema = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      description: productDescriptionText || product.name,
      ...(product.sku ? { sku: product.sku } : {}),
      ...(imageUrls.length > 0 ? { image: imageUrls } : {}),
      ...(product.brand?.name ? { brand: { '@type': 'Brand', name: product.brand.name } } : {}),
      offers: {
        '@type': 'Offer',
        url: productUrl,
        priceCurrency: 'PEN',
        price: effectivePrice.toFixed(2),
        availability,
        itemCondition: 'https://schema.org/NewCondition'
      }
    };

    if (Array.isArray(product.reviews) && product.reviews.length > 0) {
      const validRatings = product.reviews
        .map((r) => Number(r.rating))
        .filter((n) => !Number.isNaN(n) && n > 0);
      if (validRatings.length > 0) {
        const avg = validRatings.reduce((acc, n) => acc + n, 0) / validRatings.length;
        productSchema.aggregateRating = {
          '@type': 'AggregateRating',
          ratingValue: avg.toFixed(1),
          reviewCount: validRatings.length
        };
      }
    }

    const breadcrumbItems = [
      { '@type': 'ListItem', position: 1, name: 'Inicio', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: 'Catálogo', item: `${SITE_URL}/catalog` }
    ];
    if (product.category?.slug && product.category?.name) {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: 3,
        name: product.category.name,
        item: `${SITE_URL}/catalog?category_id=${encodeURIComponent(product.category.slug)}`
      });
    }
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: breadcrumbItems.length + 1,
      name: product.name,
      item: productUrl
    });

    upsertJsonLd('ld-product', productSchema);
    upsertJsonLd('ld-breadcrumb', {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems
    });

    return () => {
      removeJsonLd('ld-product');
      removeJsonLd('ld-breadcrumb');
    };
  }, [product, imagesList, productDescriptionText, slug]);

  const handlePrevImage = () => {
    if (imagesList.length <= 1) return;
    setCurrentImageIndex((prev) => (prev - 1 + imagesList.length) % imagesList.length);
  };

  const handleNextImage = () => {
    if (imagesList.length <= 1) return;
    setCurrentImageIndex((prev) => (prev + 1) % imagesList.length);
  };

  if (loading) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-2xl font-semibold text-gray-900">Producto no encontrado</h2>
        <Link to="/catalog" className="text-brand-red font-medium hover:underline">Volver al Catálogo</Link>
      </div>
    );
  }

  const price = Number(product.price) || 0;
  const isPriceValid = price > 0;
  const previousPrice = Number(product.previous_price) || 0;
  const hasVisualOffer = Boolean(previousPrice && previousPrice > price);
  const discountPercent = hasVisualOffer ? Math.round(((previousPrice - price) / previousPrice) * 100) : 0;
  const stockCount = product.available_stock !== undefined
    ? Number(product.available_stock)
    : Math.max(0, Number(product.stock || 0) - Number(product.reserved_stock || 0));
  const isAvailable = stockCount > 0;
  const canPurchase = isAvailable && isPriceValid;

  // Stock Urgency Bar Data (Cálculo derivado directo)
  const stockBarInfo = (() => {
    const MAX_STOCK_REF = 15;
    if (stockCount <= 0) {
      return {
        text: '● Agotado - Sin unidades disponibles',
        textColor: 'text-red-700',
        barColor: 'bg-red-600',
        percent: 0
      };
    }
    if (stockCount <= 2) {
      return {
        text: `● ${stockCount} disponibles - ¡Aprovecha! solo ${stockCount === 1 ? 'queda 1 unidad' : 'quedan 2 unidades'}`,
        textColor: 'text-red-700',
        barColor: 'bg-red-600',
        percent: Math.min(100, Math.max(12, Math.round((stockCount / MAX_STOCK_REF) * 100)))
      };
    }
    if (stockCount <= 5) {
      return {
        text: `● ${stockCount} disponibles - ¡Aprovecha! solo quedan pocos en stock`,
        textColor: 'text-amber-600',
        barColor: 'bg-amber-500',
        percent: Math.min(100, Math.max(20, Math.round((stockCount / MAX_STOCK_REF) * 100)))
      };
    }
    return {
      text: `● ${stockCount} disponibles - Aprovecha este producto antes de que se acabe`,
      textColor: 'text-emerald-700',
      barColor: 'bg-emerald-600',
      percent: Math.min(100, Math.max(30, Math.round((stockCount / MAX_STOCK_REF) * 100)))
    };
  })();

  const formatPriceWithSup = (amount, colorClass = "text-gray-900") => {
    const num = Number(amount) || 0;
    const intPart = Math.floor(num);
    const decPart = (num % 1).toFixed(2).slice(2);
    return (
      <span className={`inline-flex items-baseline font-semibold ${colorClass}`}>
        <span>S/ {intPart.toLocaleString('es-PE')}</span>
        <sup className="text-xs sm:text-sm ml-0.5 font-medium leading-none">{decPart}</sup>
      </span>
    );
  };

  const highlightedSpecs = specsData.filter(s => s.highlight);

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-10">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center space-x-2 text-sm text-gray-500 flex-wrap gap-y-1">
        <Link to="/catalog" className="hover:text-brand-red flex items-center transition-colors">
          <ArrowLeft className="w-4 h-4 mr-1" /> Catálogo
        </Link>
        <span>/</span>
        <span className="font-semibold text-gray-800">{product.category?.name || 'General'}</span>
        <span>/</span>
        <span className="text-gray-400 truncate max-w-xs">{product.name}</span>
      </div>

      {/* Main Detail Grid Card */}
      <div className="bg-white p-6 sm:p-8 rounded-lg border border-gray-200 shadow-sm grid grid-cols-1 lg:grid-cols-2 gap-10">
        {/* Images Gallery Carousel */}
        <div className="space-y-4">
          <div
            onMouseMove={handleGalleryMouseMove}
            onMouseLeave={handleGalleryMouseLeave}
            className="bg-white rounded-2xl flex items-center justify-center h-[340px] sm:h-[440px] md:h-[480px] lg:h-[520px] relative overflow-hidden group select-none"
          >
            {/* Horizontal Sliding Filmstrip Gallery with Magnetic Hover Zoom */}
            <div className={`w-full h-full overflow-hidden ${zoomState.active ? 'lg:cursor-zoom-out' : 'lg:cursor-zoom-in'}`}>
              {imagesList.length > 0 ? (
                <div
                  className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-transform"
                  style={{ transform: `translateX(-${currentImageIndex * 100}%)` }}
                >
                  {imagesList.map((img, idx) => {
                    const isZoomedSlide = zoomState.active && currentImageIndex === idx;
                    return (
                      <div
                        key={img.id || img.image_url || idx}
                        className="w-full h-full flex-shrink-0 flex items-center justify-center p-2 overflow-hidden"
                      >
                        <div
                          className="w-full h-full flex items-center justify-center transition-transform duration-200 ease-out will-change-transform"
                          style={{
                            transformOrigin: `${zoomState.x}% ${zoomState.y}%`,
                            transform: isZoomedSlide ? 'scale(2)' : 'scale(1)'
                          }}
                        >
                          <ProductImage
                            src={img.image_url}
                            alt={`${product.name} - Vista ${idx + 1}`}
                            className="w-full h-full object-contain select-none"
                            size="xl"
                            loading={idx === 0 ? 'eager' : 'lazy'}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="w-full h-full flex items-center justify-center p-2 overflow-hidden">
                  <div
                    className="w-full h-full flex items-center justify-center transition-transform duration-200 ease-out will-change-transform"
                    style={{
                      transformOrigin: `${zoomState.x}% ${zoomState.y}%`,
                      transform: zoomState.active ? 'scale(2)' : 'scale(1)'
                    }}
                  >
                    <ProductImage
                      src={product.image_url || null}
                      alt={product.name}
                      className="w-full h-full object-contain select-none"
                      size="xl"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Carousel Navigation Arrows (Stop zoom immediately on hover) */}
            {imagesList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImage}
                  onMouseEnter={handleGalleryMouseLeave}
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-brand-red text-gray-800 hover:text-white flex items-center justify-center backdrop-blur-md shadow-md border border-gray-200/60 transition-all duration-200 hover:scale-105 active:scale-95 z-20 cursor-pointer opacity-90 group-hover:opacity-100"
                  aria-label="Imagen anterior"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={handleNextImage}
                  onMouseEnter={handleGalleryMouseLeave}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-brand-red text-gray-800 hover:text-white flex items-center justify-center backdrop-blur-md shadow-md border border-gray-200/60 transition-all duration-200 hover:scale-105 active:scale-95 z-20 cursor-pointer opacity-90 group-hover:opacity-100"
                  aria-label="Siguiente imagen"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>

                {/* Counter indicator */}
                <span className="absolute bottom-3 right-3 bg-slate-900/70 text-white text-[10px] font-medium px-2.5 py-1 rounded-full backdrop-blur-sm z-20 shadow-sm pointer-events-none tracking-wider">
                  {currentImageIndex + 1} / {imagesList.length}
                </span>
              </>
            )}
          </div>

          {/* Synchronized Thumbnails */}
          {imagesList.length > 1 && (
            <div className="flex items-center overflow-x-auto pb-2 pt-1 px-1 scrollbar-none">
              {imagesList.map((img, idx) => {
                const isActive = currentImageIndex === idx;
                return (
                  <React.Fragment key={idx}>
                    {idx > 0 && (
                      <span
                        className="h-10 sm:h-12 w-px bg-gray-200/90 flex-shrink-0 mx-1.5 sm:mx-2"
                        aria-hidden="true"
                      />
                    )}
                    <button
                      ref={(el) => (thumbnailRefs.current[idx] = el)}
                      type="button"
                      onClick={() => setCurrentImageIndex(idx)}
                      className={`w-16 h-16 sm:w-20 sm:h-20 flex items-center justify-center p-1.5 transition-all duration-200 cursor-pointer relative flex-shrink-0 border-b-2 ${
                        isActive
                          ? 'border-brand-red opacity-100'
                          : 'border-transparent opacity-70 hover:opacity-100'
                      }`}
                      title={`Ver imagen ${idx + 1}`}
                    >
                      <ProductImage
                        src={img.image_url}
                        alt={`Miniatura ${idx + 1}`}
                        className="w-full h-full object-contain"
                        size="xs"
                        showText={false}
                      />
                      {img.is_primary && (
                        <span
                          className="absolute top-1 left-1 w-4 h-4 bg-brand-red text-white rounded-full flex items-center justify-center text-[9px] z-10 shadow-xs leading-none font-medium pointer-events-none"
                          title="Imagen Principal"
                        >
                          ★
                        </span>
                      )}
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Product Purchase & Info Box */}
        <div className="space-y-6 flex flex-col justify-between">
          <div className="space-y-4">
            {/* Header Meta: Brand & SKU */}
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                {product.brand?.name || 'SUPERLAPTOP'}
              </span>

              <span className="text-xs text-gray-400 font-mono">SKU: {product.sku}</span>
            </div>

            {/* Discount Badge above title (when visual offer is active) */}
            {hasVisualOffer && (
              <div className="flex items-center pt-1">
                <span className="inline-flex items-center gap-1.5 bg-red-50 text-brand-red border border-red-200 text-xs sm:text-sm font-semibold px-3 py-1 rounded-md shadow-2xs">
                  <Tag className="w-4 h-4 text-brand-red flex-shrink-0" />
                  <span>{discountPercent}% de descuento</span>
                </span>
              </div>
            )}

            <h1 className="text-xl sm:text-3xl font-semibold text-gray-900 leading-tight">
              {product.name}
            </h1>

            {/* Price Section (White background with clean horizontal divider below product name) */}
            <div className="bg-white pt-4 pb-1 border-t border-gray-200/80 flex flex-wrap items-baseline justify-between gap-3">
              <div className="flex flex-wrap items-baseline gap-3 sm:gap-4">
                {!isPriceValid ? (
                  <div className="text-2xl sm:text-3xl font-semibold text-gray-900">
                    Consultar precio
                  </div>
                ) : (
                  <>
                    {/* Real Selling Price (Charged in Cart & Checkout) */}
                    <div className="text-2xl sm:text-3xl font-semibold">
                      {formatPriceWithSup(price, hasVisualOffer ? "text-brand-red" : "text-gray-900")}
                    </div>

                    {/* Previous Price (Strikethrough list price) */}
                    {hasVisualOffer && (
                      <div className="text-sm sm:text-base text-gray-400 line-through font-semibold flex items-baseline">
                        <span>S/ {Math.floor(previousPrice).toLocaleString('es-PE')}</span>
                        <sup className="text-[10px] sm:text-xs ml-0.5 leading-none">{(previousPrice % 1).toFixed(2).slice(2)}</sup>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="text-right">
                <span className="text-[11px] font-medium text-gray-500 block">
                  {!isPriceValid
                    ? 'Cotización personalizada'
                    : isAvailable
                    ? `Disponibilidad: ${stockCount} unidades`
                    : 'Sin unidades en almacén'}
                </span>
                <span className="text-[10px] text-emerald-600 font-semibold flex items-center justify-end">
                  <Check className="w-3 h-3 mr-0.5" /> Entrega Inmediata
                </span>
              </div>
            </div>

            {/* Highlighted Specs (Sleek open layout separated by vertical divider bars) */}
            {highlightedSpecs.length > 0 && (
              <div className="pt-2">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-y-3 sm:gap-y-0 border-y border-slate-100 py-3">
                  {highlightedSpecs.map((sp, idx) => {
                    const IconComp = sp.icon;
                    return (
                      <div
                        key={idx}
                        className={`flex items-center space-x-2.5 min-w-0 ${
                          idx % 2 === 1 ? 'border-l border-slate-200 pl-3 sm:pl-3' : 'pr-2 sm:pr-3'
                        } ${
                          idx > 0 ? 'sm:border-l sm:border-slate-200 sm:pl-3' : 'sm:pl-0'
                        } sm:last:pr-0`}
                      >
                        <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-md bg-brand-red/10 text-brand-red flex items-center justify-center flex-shrink-0">
                          <IconComp className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-[9px] sm:text-[10px] font-medium text-gray-400 uppercase tracking-wider block truncate leading-none mb-0.5">
                            {sp.key}
                          </span>
                          <span className="text-[11px] sm:text-xs font-semibold text-gray-900 block truncate leading-tight">
                            {sp.val}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Action Controls & Stock Validation */}
          <div className="space-y-3 sm:space-y-4 pt-4 border-t border-gray-100">
            {/* Dynamic Stock Urgency Bar */}
            <div className="space-y-1.5 pb-1">
              <div className={`text-sm font-medium ${stockBarInfo.textColor} flex items-center`}>
                <span>{stockBarInfo.text}</span>
              </div>
              <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${stockBarInfo.barColor}`}
                  style={{ width: `${stockBarInfo.percent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 sm:gap-4">
              {/* Quantity Selector */}
              <div className="flex items-center border border-gray-300 rounded-md bg-gray-50 flex-shrink-0">
                <button
                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                  disabled={!canPurchase}
                  className="p-2 sm:p-2.5 text-gray-600 hover:text-brand-red transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  aria-label="Disminuir cantidad"
                >
                  <Minus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <span className="px-2.5 sm:px-3.5 font-semibold text-xs sm:text-sm text-gray-900">{quantity}</span>
                <button
                  onClick={() => setQuantity(Math.min(stockCount, quantity + 1))}
                  disabled={!canPurchase || quantity >= stockCount}
                  className="p-2 sm:p-2.5 text-gray-600 hover:text-brand-red transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  aria-label="Aumentar cantidad"
                >
                  <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>

              {/* Add to Cart Button (Outline dark style) */}
              <button
                onClick={() => addItem(product, quantity)}
                disabled={!canPurchase}
                className={`flex-1 font-semibold py-2.5 sm:py-3.5 px-3 sm:px-6 rounded-md flex items-center justify-center space-x-1.5 sm:space-x-2 transition-all text-[11px] sm:text-xs md:text-sm text-center leading-tight whitespace-normal break-words min-h-[44px] ${
                  canPurchase
                    ? 'bg-white border-2 border-slate-900 text-slate-900 hover:bg-slate-900 hover:text-white cursor-pointer active:scale-95'
                    : 'bg-gray-200 border-2 border-gray-200 text-gray-400 cursor-not-allowed opacity-60 pointer-events-none shadow-none'
                }`}
              >
                <ShoppingCart className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
                <span className="break-words">
                  {!isPriceValid ? 'Precio por consultar' : isAvailable ? 'Agregar al Carrito' : 'Agotado'}
                </span>
              </button>
            </div>

            {/* Buy Now Button (Primary brand-red solid CTA) */}
            <button
              type="button"
              onClick={(e) => {
                if (!canPurchase) return;
                triggerChristmasFirework(e.currentTarget);
                addItem(product, 1);
                closeCart();
                navigate('/checkout');
              }}
              disabled={!canPurchase}
              className={`w-full font-semibold py-2.5 sm:py-3.5 px-3 sm:px-6 rounded-md flex items-center justify-center space-x-2 shadow-lg transition-transform text-[11px] sm:text-xs md:text-sm text-center leading-tight whitespace-normal break-words min-h-[44px] ${
                canPurchase
                  ? 'bg-brand-red hover:bg-brand-red-hover text-white cursor-pointer active:scale-95 btn-patria-cta'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed opacity-60 pointer-events-none shadow-none'
              }`}
            >
              <Zap className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
              <span>Comprar ahora</span>
            </button>

            {/* Direct WhatsApp Purchase Button (Outline green #25D366) */}
            <a
              href={generateWhatsAppOrderUrl([{
                name: product.name,
                sku: product.sku,
                quantity,
                price: isPriceValid ? Number(product.offer_price || product.price) : 0
              }])}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackWhatsAppClick({
                source: 'product_detail',
                product: { ...product, quantity },
                value: isPriceValid ? Number(product.offer_price || product.price) * quantity : 0
              })}
              className="w-full bg-white border-2 border-[#25D366] text-[#1ea851] hover:bg-[#25D366]/10 font-semibold py-2.5 sm:py-3.5 px-3 sm:px-6 rounded-md flex items-center justify-center space-x-2 transition-all active:scale-95 text-[11px] sm:text-xs md:text-sm text-center leading-tight whitespace-normal break-words min-h-[44px] cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0" />
              <span className="break-words">
                {!isPriceValid ? 'Consultar precio y disponibilidad por WhatsApp' : 'Consultar / Comprar por WhatsApp'}
              </span>
            </a>

            {/* Service Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-gray-200 border-t border-gray-200/80 pt-3 mt-1 text-[11px] sm:text-xs">
              <div className="flex items-center justify-center sm:justify-start space-x-2 text-gray-600 py-2 sm:py-1 sm:pr-4 min-w-0">
                <Truck className="w-4 h-4 text-gray-900 flex-shrink-0" strokeWidth={1.75} />
                <span className="break-words leading-tight">
                  Envío express en <strong className="font-bold text-gray-900">24 horas</strong>
                </span>
              </div>
              <div className="flex items-center justify-center sm:justify-start space-x-2 text-gray-600 py-2 sm:py-1 sm:pl-4 min-w-0">
                <ShieldCheck className="w-4 h-4 text-gray-900 flex-shrink-0" strokeWidth={1.75} />
                <span className="break-words leading-tight">
                  Garantía Oficial <strong className="font-bold text-gray-900">12 meses</strong>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* TECHNICAL SPECIFICATIONS SECTION */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
        <div className="border-b border-gray-200 bg-gray-50/80 px-6 py-4 flex items-center space-x-2">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900">Especificaciones Técnicas</h3>
        </div>

        <div className="p-6 sm:p-8 space-y-8">
          {/* High-level Feature Strip (Flat & Sharp-Edged single container) */}
          {highlightedSpecs.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider">
                Características Destacadas
              </h4>
              <div className="bg-gray-100 rounded-none shadow-none border-0 py-7 sm:py-9 px-4 sm:px-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8">
                  {highlightedSpecs.map((sp, idx) => {
                    const IconComp = sp.icon;
                    return (
                      <div key={idx} className="flex flex-col items-center text-center space-y-2.5 min-w-0">
                        <IconComp className="w-6 h-6 sm:w-7 sm:h-7 text-gray-900 flex-shrink-0" strokeWidth={1.5} />
                        <div className="space-y-0.5 min-w-0 w-full">
                          <span className="text-xs sm:text-sm font-bold text-gray-900 break-words leading-tight block">
                            {sp.val}
                          </span>
                          <span className="text-[11px] sm:text-xs font-normal text-gray-600 block truncate">
                            {sp.key}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Complete Specifications Key-Value Responsive Container */}
          <div className="space-y-4">
            <h4 className="text-sm font-semibold text-gray-900 flex items-center">
               Ficha Técnica Detallada
            </h4>

            <div className="w-full bg-white">
              <div className="divide-y divide-gray-200/80 border-t border-b border-gray-200/80">
                {specsData.map((item, idx) => (
                  <div
                    key={idx}
                    className={`py-3 px-2 sm:py-3.5 sm:px-4 flex flex-col sm:flex-row sm:items-start transition-colors gap-1 sm:gap-4 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-gray-50/70'
                    } hover:bg-red-50/30`}
                  >
                    {/* Property Key Label */}
                    <div className="font-medium text-gray-600 w-full sm:w-1/3 flex-shrink-0 text-[11px] sm:text-xs md:text-sm">
                      <span className="break-words leading-tight">{item.key}</span>
                    </div>

                    {/* Property Value (Auto-wrapping text with responsive sizing) */}
                    <div className="font-semibold text-gray-900 w-full sm:w-2/3 break-words leading-snug text-[11px] sm:text-xs md:text-sm min-w-0">
                      {item.val}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Product Description Block (SEO & Shopper Summary) */}
          {productDescriptionText && (
            <div className="space-y-2.5 pt-2">
              <h4 className="text-sm font-semibold text-gray-900 flex items-center">
                <FileText className="w-4 h-4 mr-2 text-gray-800" /> Descripción del Producto
              </h4>
              <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">
                {productDescriptionText}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Related Products Section */}
      {relatedProducts.length > 0 && (
        <div className="space-y-6">
          <h3 className="text-xl font-semibold text-gray-900 flex items-center">
            <RefreshCw className="w-5 h-5 mr-2 text-brand-red" /> Productos Relacionados
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4 md:gap-6">
            {relatedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
