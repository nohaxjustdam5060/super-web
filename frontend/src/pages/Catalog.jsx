import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { Filter, Grid, List, Search, RefreshCw, ChevronDown, CheckCircle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import ProductCard from '../components/ProductCard';
import DualRangeSlider from '../components/DualRangeSlider';
import axiosClient from '../api/axiosClient';

const SORT_OPTIONS = [
  { value: 'newest', label: 'Más recientes' },
  { value: 'price_asc', label: 'Precio: Menor a Mayor' },
  { value: 'price_desc', label: 'Precio: Mayor a Menor' },
  { value: 'name', label: 'Nombre A-Z' }
];

export default function Catalog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [desktopFiltersOpen, setDesktopFiltersOpen] = useState(true);
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sortRef.current && !sortRef.current.contains(e.target)) {
        setSortOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setSortOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Items per page limit (default 12)
  const [itemsPerPage, setItemsPerPage] = useState(12);

  // Pagination Metadata state returned from backend
  const [paginationInfo, setPaginationInfo] = useState({
    total: 0,
    page: 1,
    limit: 12,
    totalPages: 1
  });

  // Filter Options State (Dynamic counts from backend)
  const [filterOptions, setFilterOptions] = useState({
    brandOptions: [],
    processors: [],
    ramOptions: [],
    storageOptions: [],
    screenOptions: [],
    keyboardOptions: [],
    gpuOptions: [],
    osOptions: [],
    colorOptions: [],
    batteryOptions: [],
    connectivityOptions: []
  });

  // Filter States from URL search params
  const search = searchParams.get('search') || '';
  const categoryId = searchParams.get('category_id') || '';
  const brandId = searchParams.get('brand_id') || '';
  const minPrice = searchParams.get('min_price') || '';
  const maxPrice = searchParams.get('max_price') || '';
  const inStock = searchParams.get('in_stock') || '';
  const sort = searchParams.get('sort') || 'newest';
  const currentPage = parseInt(searchParams.get('page') || '1', 10);

  // Spec Multi-select filter values (comma-separated string in URL params)
  const selectedProcessors = (searchParams.get('processor_family') || '').split(',').filter(Boolean);
  const selectedRam = (searchParams.get('ram_gb') || '').split(',').filter(Boolean);
  const selectedStorage = (searchParams.get('storage') || '').split(',').filter(Boolean);
  const selectedScreen = (searchParams.get('screen_range') || '').split(',').filter(Boolean);

  const [categoriesTree, setCategoriesTree] = useState([]);

  // Local state for debouncing price range filters
  const [priceInputs, setPriceInputs] = useState({
    min: minPrice,
    max: maxPrice
  });

  // Keep local inputs in sync when URL changes externally (e.g. clearFilters, navigation)
  useEffect(() => {
    setPriceInputs({
      min: minPrice,
      max: maxPrice
    });
  }, [minPrice, maxPrice]);

  // Debounced effect (450ms) to update URL params from local price inputs
  useEffect(() => {
    const currentMin = searchParams.get('min_price') || '';
    const currentMax = searchParams.get('max_price') || '';

    if (priceInputs.min === currentMin && priceInputs.max === currentMax) {
      return;
    }

    const timer = setTimeout(() => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (priceInputs.min) {
          next.set('min_price', priceInputs.min);
        } else {
          next.delete('min_price');
        }

        if (priceInputs.max) {
          next.set('max_price', priceInputs.max);
        } else {
          next.delete('max_price');
        }

        next.delete('page'); // Reset to page 1
        return next;
      });
    }, 450);

    return () => clearTimeout(timer);
  }, [priceInputs.min, priceInputs.max]);

  // Fetch Categories tree once on mount
  useEffect(() => {
    axiosClient.get('/products/categories')
      .then((res) => {
        if (res.data.success && res.data.categories) {
          setCategoriesTree(res.data.categories);
        }
      })
      .catch((err) => console.error('Error fetching categories list:', err));
  }, []);

  // Fetch Contextual Filter Options whenever active category or search query changes
  useEffect(() => {
    const params = {};
    if (categoryId) params.category_id = categoryId;
    if (search) params.search = search;

    axiosClient.get('/products/filters', { params })
      .then((res) => {
        if (res.data.success && res.data.filters) {
          setFilterOptions(res.data.filters);
        }
      })
      .catch((err) => console.error('Error fetching filter options:', err));
  }, [categoryId, search]);

  // Fetch Paginated Products from Backend whenever searchParams or itemsPerPage change
  useEffect(() => {
    setLoading(true);
    setProducts([]); // Immediately clear previous products to prevent flash
    const params = new URLSearchParams(searchParams);
    
    // Ensure page and limit parameters are explicitly sent to backend
    if (!params.has('page')) params.set('page', String(currentPage));
    if (!params.has('limit')) params.set('limit', String(itemsPerPage));

    const query = params.toString();

    axiosClient.get(`/products?${query}`)
      .then((res) => {
        if (res.data.success) {
          setProducts(res.data.products || []);
          if (res.data.pagination) {
            setPaginationInfo(res.data.pagination);
          } else {
            const tot = res.data.total || (res.data.products || []).length;
            const lim = Number(params.get('limit')) || 12;
            const pg = Number(params.get('page')) || 1;
            setPaginationInfo({
              total: tot,
              page: pg,
              limit: lim,
              totalPages: Math.ceil(tot / lim) || 1
            });
          }
        }
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [searchParams, itemsPerPage]);

  // Handler for single-select filters (category, brand, min_price, max_price, sort)
  const handleFilterChange = (key, value) => {
    const newParams = new URLSearchParams(searchParams);
    if (value) {
      newParams.set(key, value);
    } else {
      newParams.delete(key);
    }
    // Always reset to page 1 when changing any filter
    newParams.delete('page');
    setSearchParams(newParams);
  };

  // Helper to test if a multi-select filter option is checked (with URI decoding and case normalization)
  const isOptionChecked = (paramKey, rawOptionValue) => {
    if (!rawOptionValue) return false;
    const target = String(rawOptionValue).trim().toLowerCase();
    const currentValues = (searchParams.get(paramKey) || '')
      .split(',')
      .map((v) => decodeURIComponent(v).trim())
      .filter(Boolean);
    return currentValues.some((v) => v.toLowerCase() === target);
  };

  // Handler for multi-select spec filters with normalized toggle and clean parameter removal
  const handleMultiSelectFilter = (paramKey, rawValue) => {
    if (!rawValue) return;
    const newParams = new URLSearchParams(searchParams);
    const targetVal = String(rawValue).trim();
    const targetValLower = targetVal.toLowerCase();

    const currentValues = (newParams.get(paramKey) || '')
      .split(',')
      .map((v) => decodeURIComponent(v).trim())
      .filter(Boolean);

    const existingIndex = currentValues.findIndex((v) => v.toLowerCase() === targetValLower);

    let updated;
    if (existingIndex > -1) {
      updated = currentValues.filter((_, idx) => idx !== existingIndex);
    } else {
      updated = [...currentValues, targetVal];
    }

    if (updated.length > 0) {
      newParams.set(paramKey, updated.join(','));
    } else {
      newParams.delete(paramKey);
    }

    newParams.delete('page');
    setSearchParams(newParams);
  };

  // Helper to detect if active category belongs to Laptop family
  const isLaptopCategory = () => {
    if (!categoryId) return false;
    const catLower = categoryId.toLowerCase();
    if (
      catLower.includes('laptop') ||
      catLower.includes('thinbook') ||
      catLower.includes('convertible') ||
      catLower.includes('2-en-1') ||
      catLower === 'laptops'
    ) {
      return true;
    }

    const findCategory = (items) => {
      for (const item of items) {
        if (item.id === categoryId || item.slug === categoryId) return item;
        if (item.subcategories?.length) {
          const found = findCategory(item.subcategories);
          if (found) return found;
        }
      }
      return null;
    };

    const target = findCategory(categoriesTree);
    if (target) {
      const nameL = target.name.toLowerCase();
      const slugL = target.slug.toLowerCase();
      if (
        nameL.includes('laptop') || nameL.includes('thinbook') || nameL.includes('convertible') || nameL.includes('2 en 1') ||
        slugL.includes('laptop') || slugL.includes('thinbook') || slugL.includes('convertible')
      ) {
        return true;
      }
    }
    return false;
  };

  // Helper to extract specific dynamic JSON attribute by potential key names
  const getDynamicAttributeGroup = (possibleKeys) => {
    if (!filterOptions.attributeOptions) return null;
    const foundKey = Object.keys(filterOptions.attributeOptions).find((k) =>
      possibleKeys.some((p) => k.toUpperCase().includes(p.toUpperCase()))
    );
    if (!foundKey) return null;
    return { name: foundKey, list: filterOptions.attributeOptions[foundKey] };
  };

  // Handler for page navigation buttons
  const handlePageChange = (newPage) => {
    const newParams = new URLSearchParams(searchParams);
    if (newPage > 1) {
      newParams.set('page', String(newPage));
    } else {
      newParams.delete('page');
    }
    setSearchParams(newParams);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Handler for changing items per page limit
  const handleItemsPerPageChange = (newLimit) => {
    setItemsPerPage(newLimit);
    const newParams = new URLSearchParams(searchParams);
    newParams.set('limit', String(newLimit));
    newParams.delete('page'); // Reset to page 1
    setSearchParams(newParams);
  };

  const clearFilters = () => {
    setPriceInputs({ min: '', max: '' });
    setSearchParams({});
  };

  const activeFiltersCount = [
    brandId, minPrice, maxPrice, inStock, search,
    searchParams.get('processor_family'),
    searchParams.get('ram_gb'),
    searchParams.get('storage'),
    searchParams.get('screen_range'),
    searchParams.get('tarjeta_grafica'),
    searchParams.get('teclado'),
    searchParams.get('so'),
    searchParams.get('color'),
    searchParams.get('bateria'),
    searchParams.get('conectividad')
  ].filter(Boolean).length;

  // Pagination Display Calculations
  const { total, page: backendPage, limit: backendLimit, totalPages } = paginationInfo;
  const safeCurrentPage = Math.min(Math.max(backendPage || currentPage, 1), totalPages || 1);

  const startIndex = total > 0 ? (safeCurrentPage - 1) * backendLimit + 1 : 0;
  const endIndex = Math.min(safeCurrentPage * backendLimit, total);

  // Helper to generate dynamic page numbers list with ellipsis
  const getPageNumbers = () => {
    const pages = [];
    const maxVisiblePages = 5;

    if (totalPages <= maxVisiblePages) {
      for (let i = 1; i <= totalPages; i++) {
        pages.push(i);
      }
    } else {
      pages.push(1);
      let start = Math.max(2, safeCurrentPage - 1);
      let end = Math.min(totalPages - 1, safeCurrentPage + 1);

      if (safeCurrentPage <= 3) {
        end = 4;
      } else if (safeCurrentPage >= totalPages - 2) {
        start = totalPages - 3;
      }

      if (start > 2) {
        pages.push('...');
      }

      for (let i = start; i <= end; i++) {
        pages.push(i);
      }

      if (end < totalPages - 1) {
        pages.push('...');
      }

      pages.push(totalPages);
    }
    return pages;
  };

  // Lookup official Category or Subcategory Name by slug or id
  const getCategoryName = (slugOrId) => {
    if (!slugOrId) return '';
    if (categoriesTree && categoriesTree.length > 0) {
      for (const parent of categoriesTree) {
        if (parent.slug === slugOrId || parent.id === slugOrId) return parent.name;
        if (parent.subcategories) {
          for (const sub of parent.subcategories) {
            if (sub.slug === slugOrId || sub.id === slugOrId) return sub.name;
          }
        }
      }
    }
    return slugOrId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  };

  // Lookup Brand Name by slug or id
  const getBrandName = (brandSlugOrId) => {
    if (!brandSlugOrId) return '';
    const found = filterOptions.brandOptions?.find(
      (b) => b.slug === brandSlugOrId || b.id === brandSlugOrId
    );
    if (found) return found.name;
    return brandSlugOrId.replace(/-/g, ' ').toUpperCase();
  };

  // Breadcrumb generation based on active category, search or brand
  const getBreadcrumbs = () => {
    const crumbs = [];

    if (search) {
      crumbs.push({ name: 'Catálogo', link: '/catalog' });
      crumbs.push({ name: `Búsqueda: "${search}"`, link: null });
      return crumbs;
    }

    if (categoryId) {
      const items = String(categoryId).split(',').map((s) => s.trim()).filter(Boolean);

      if (items.length > 1) {
        // Multi-category (e.g. Convertibles + ThinkBook)
        let parentCat = null;
        for (const parent of categoriesTree) {
          if (parent.subcategories?.some((sub) => items.includes(sub.slug) || items.includes(sub.id))) {
            parentCat = parent;
            break;
          }
        }
        if (parentCat) {
          crumbs.push({ name: parentCat.name, link: `/catalog?category_id=${parentCat.slug}` });
        }
        crumbs.push({ name: getDynamicTitle(), link: null });
        return crumbs;
      }

      // Single category
      const targetSlugOrId = items[0];
      let foundParent = null;
      let foundSub = null;

      for (const parent of categoriesTree) {
        if (parent.slug === targetSlugOrId || parent.id === targetSlugOrId) {
          foundParent = parent;
          break;
        }
        if (parent.subcategories) {
          for (const sub of parent.subcategories) {
            if (sub.slug === targetSlugOrId || sub.id === targetSlugOrId) {
              foundParent = parent;
              foundSub = sub;
              break;
            }
          }
          if (foundSub) break;
        }
      }

      if (foundSub && foundParent) {
        // Subcategory level (e.g. Inicio / Laptops / Laptops de Consumo)
        crumbs.push({ name: foundParent.name, link: `/catalog?category_id=${foundParent.slug}` });
        crumbs.push({ name: foundSub.name, link: null });
      } else if (foundParent) {
        // Main category level (e.g. Inicio / Laptops)
        crumbs.push({ name: foundParent.name, link: null });
      } else {
        crumbs.push({ name: getCategoryName(categoryId), link: null });
      }

      return crumbs;
    }

    if (brandId) {
      crumbs.push({ name: 'Catálogo', link: '/catalog' });
      crumbs.push({ name: getBrandName(brandId), link: null });
      return crumbs;
    }

    if (searchParams.get('is_featured') === 'true') {
      crumbs.push({ name: 'Catálogo', link: '/catalog' });
      crumbs.push({ name: 'Destacados', link: null });
      return crumbs;
    }

    crumbs.push({ name: 'Catálogo', link: null });
    return crumbs;
  };

  // Dynamic Title h1 Computation (Title Case)
  const getDynamicTitle = () => {
    if (search) {
      return `Resultados para "${search}"`;
    }
    if (categoryId) {
      if (categoryId === 'convertibles,thinbooks') return 'Convertibles & ThinkBook';
      return getCategoryName(categoryId);
    }
    if (brandId) {
      const bName = getBrandName(brandId);
      return `Productos ${bName}`;
    }
    if (searchParams.get('is_featured') === 'true') {
      return 'Ofertas y Productos Destacados';
    }
    return 'Catálogo de Productos';
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-6 sm:py-8 space-y-6">
      {/* Header (Minimalist bottom horizontal divider line) */}
      <div className="border-b border-slate-200 pb-4 sm:pb-5 space-y-3">
        {/* 1. Breadcrumbs */}
        <nav aria-label="Breadcrumb" className="flex items-center space-x-2 text-xs sm:text-sm text-slate-400 flex-wrap">
          <Link to="/" className="hover:text-brand-red transition-colors">
            Inicio
          </Link>
          {getBreadcrumbs().map((crumb, idx) => (
            <React.Fragment key={idx}>
              <span className="text-slate-300">/</span>
              {crumb.link ? (
                <Link to={crumb.link} className="hover:text-brand-red transition-colors">
                  {crumb.name}
                </Link>
              ) : (
                <span className="text-slate-600 font-medium">{crumb.name}</span>
              )}
            </React.Fragment>
          ))}
        </nav>

        {/* 2. Main Row: Title + Minimalist Count Badge */}
        <div className="flex items-center flex-wrap gap-2.5 sm:gap-3 pt-1">
          <h1 className="text-2xl sm:text-3xl font-medium tracking-tight text-slate-900">
            {getDynamicTitle()}
          </h1>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 border border-slate-200/60">
            {total === 1 ? '1 producto' : `${total.toLocaleString('es-PE')} productos`}
          </span>
        </div>
      </div>

      {/* Unified Horizontal Toolbar: Filters Title (Left) + Sort & View Toggles (Right) */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-3.5">
        {/* Left: Desktop "Filtros del Catálogo" + Clear, Mobile Filter Toggle */}
        <div className="flex items-center gap-3">
          <div className="hidden lg:flex items-center gap-3">
            <button
              type="button"
              onClick={() => setDesktopFiltersOpen((prev) => !prev)}
              aria-expanded={desktopFiltersOpen}
              className="font-semibold text-gray-900 hover:text-brand-red transition-colors flex items-center text-sm sm:text-base cursor-pointer select-none"
              title={desktopFiltersOpen ? 'Ocultar filtros' : 'Mostrar filtros'}
            >
              <Filter className="w-4 h-4 mr-2 text-brand-red" />
              <span>Filtro</span>
              {activeFiltersCount > 0 && (
                <span className="ml-1.5 text-xs font-semibold text-brand-red">({activeFiltersCount})</span>
              )}
            </button>
            {activeFiltersCount > 0 && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs text-brand-red font-medium hover:underline flex items-center cursor-pointer"
              >
                <RefreshCw className="w-3 h-3 mr-1" /> Limpiar
              </button>
            )}
          </div>

          {/* Mobile Filter Toggle Button */}
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
            className="lg:hidden bg-brand-dark hover:bg-slate-800 text-white px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center space-x-1.5 shadow active:scale-95 transition-all flex-shrink-0 cursor-pointer"
          >
            <Filter className="w-3.5 h-3.5 text-brand-red-accent flex-shrink-0" />
            <span className="truncate">Filtros {activeFiltersCount > 0 && `(${activeFiltersCount})`}</span>
          </button>
        </div>

        {/* Right: Sort Dropdown + Grid/List View Toggle */}
        <div className="flex flex-wrap items-center gap-3 sm:gap-5 justify-end min-w-0 ml-auto">
          {/* Sleek Underline Sort Dropdown */}
          <div ref={sortRef} className="relative flex items-center space-x-2 min-w-0">
            <span className="text-[10px] sm:text-xs font-medium text-gray-400 uppercase tracking-wider flex-shrink-0">
              Ordenar:
            </span>
            <button
              type="button"
              onClick={() => setSortOpen((prev) => !prev)}
              aria-expanded={sortOpen}
              className="flex items-center justify-between gap-2 pb-1 border-b border-slate-300 hover:border-brand-red focus:border-brand-red text-xs sm:text-sm font-medium text-slate-800 transition-colors cursor-pointer bg-transparent outline-none min-w-[140px] sm:min-w-[175px]"
            >
              <span className="truncate">
                {SORT_OPTIONS.find((o) => o.value === sort)?.label || 'Más recientes'}
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-slate-500 flex-shrink-0 transition-transform duration-200 ${
                  sortOpen ? 'rotate-180 text-brand-red' : ''
                }`}
              />
            </button>

            {/* Smooth Animated Dropdown Panel */}
            <div
              className={`absolute right-0 top-full mt-1.5 w-48 bg-white rounded-xl shadow-lg border border-slate-200/80 py-1.5 z-30 origin-top transition-all duration-200 ease-out ${
                sortOpen
                  ? 'opacity-100 scale-y-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 scale-y-95 -translate-y-1 pointer-events-none'
              }`}
            >
              {SORT_OPTIONS.map((opt) => {
                const isSelected = sort === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      handleFilterChange('sort', opt.value);
                      setSortOpen(false);
                    }}
                    className={`w-full text-left px-3.5 py-2 text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? 'text-brand-red font-medium bg-red-50/60'
                        : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-brand-red" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grid/List View Toggle (Separated solely by a clean vertical divider line) */}
          <div className="hidden sm:flex items-center divide-x divide-slate-300 flex-shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`pr-2.5 py-1 transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'text-brand-red' : 'text-slate-400 hover:text-slate-700'
              }`}
              aria-label="Vista cuadrícula"
              title="Vista cuadrícula"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`pl-2.5 py-1 transition-colors cursor-pointer ${
                viewMode === 'list' ? 'text-brand-red' : 'text-slate-400 hover:text-slate-700'
              }`}
              aria-label="Vista lista"
              title="Vista lista"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 sm:gap-8">
        {/* Filter Sidebar (Collapsible on Mobile & Desktop, Clean Divider Line on Desktop) */}
        <aside className={`lg:border-r lg:border-slate-200 lg:pr-6 pb-6 lg:pb-0 border-b border-slate-200 lg:border-b-0 space-y-5 h-fit ${mobileFiltersOpen ? 'block' : 'hidden'} ${desktopFiltersOpen ? 'lg:block' : 'lg:hidden'}`}>
          {activeFiltersCount > 0 && (
            <div className="flex lg:hidden items-center justify-end pb-2 border-b border-slate-200">
              <button onClick={clearFilters} className="text-xs text-brand-red font-medium hover:underline flex items-center cursor-pointer">
                <RefreshCw className="w-3 h-3 mr-1" /> Limpiar filtros
              </button>
            </div>
          )}

          {/* Render Filter Sidebar with clean consolidated options */}
          {(() => {
            const renderPriceFilter = () => (
              <div key="price_filter" className="space-y-2">
                <h4 className="font-medium text-xs sm:text-sm text-gray-800">Rango de Precio (S/)</h4>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <span className="absolute left-2.5 top-2 text-[11px] font-semibold text-gray-400 select-none">S/</span>
                    <input
                      type="number"
                      placeholder="Mín"
                      value={priceInputs.min}
                      onChange={(e) => setPriceInputs((prev) => ({ ...prev, min: e.target.value }))}
                      className="w-full bg-white border border-gray-300 rounded-xl py-1.5 pl-7 pr-2 text-xs font-semibold text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20 caret-brand-red"
                    />
                  </div>
                  <div className="relative">
                    <span className="absolute left-2.5 top-2 text-[11px] font-semibold text-gray-400 select-none">S/</span>
                    <input
                      type="number"
                      placeholder="Máx"
                      value={priceInputs.max}
                      onChange={(e) => setPriceInputs((prev) => ({ ...prev, max: e.target.value }))}
                      className="w-full bg-white border border-gray-300 rounded-xl py-1.5 pl-7 pr-2 text-xs font-semibold text-gray-800 placeholder-gray-400 outline-none transition-all duration-150 focus:border-brand-red focus:ring-2 focus:ring-brand-red/20 caret-brand-red"
                    />
                  </div>
                </div>

                <DualRangeSlider
                  min={0}
                  max={20000}
                  step={50}
                  valueMin={priceInputs.min}
                  valueMax={priceInputs.max}
                  onChange={(newMin, newMax) => setPriceInputs({ min: newMin, max: newMax })}
                />
              </div>
            );

            const renderBrandFilter = () => {
              if (!filterOptions.brandOptions || filterOptions.brandOptions.length === 0) return null;
              return (
                <div key="brand_filter" className="border-t border-slate-200/80 pt-4">
                  <h4 className="font-medium text-xs sm:text-sm text-gray-800 mb-2.5">Marca</h4>
                  <div className="space-y-1.5 text-xs max-h-48 overflow-y-auto pr-1.5">
                    {filterOptions.brandOptions.map((b) => {
                      const isChecked = isOptionChecked('brand_id', b.slug) || isOptionChecked('brand_id', b.id);
                      return (
                        <label key={b.id} className="flex items-center justify-between font-medium text-gray-700 cursor-pointer hover:text-brand-red transition-colors py-0.5">
                          <span className="flex items-center space-x-2 min-w-0 pr-1">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleMultiSelectFilter('brand_id', b.slug)}
                              className="rounded border-gray-300 text-brand-red focus:ring-brand-red cursor-pointer flex-shrink-0"
                            />
                            <span className="truncate">{b.name}</span>
                          </span>
                          <span className="text-[10px] font-medium text-gray-500 bg-gray-200/80 px-1.5 py-0.5 rounded-full flex-shrink-0">
                            {b.count}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            };

            const renderCheckboxGroup = (title, items, paramKey, valueKey = 'value', labelKey = 'value') => {
              if (!items || items.length === 0) return null;
              return (
                <div key={paramKey} className="border-t border-slate-200/80 pt-4">
                  <h4 className="font-medium text-xs sm:text-sm text-gray-800 mb-2.5">{title}</h4>
                  <div className="space-y-1.5 text-xs max-h-48 overflow-y-auto pr-1.5">
                    {items.map((item) => {
                      const val = item[valueKey];
                      const label = item[labelKey] || val;
                      const isChecked = isOptionChecked(paramKey, val);
                      return (
                        <label
                          key={val}
                          className="flex items-center justify-between font-medium text-gray-700 cursor-pointer hover:text-brand-red transition-colors py-0.5"
                        >
                          <span className="flex items-center space-x-2 min-w-0 pr-1">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleMultiSelectFilter(paramKey, val)}
                              className="rounded border-gray-300 text-brand-red focus:ring-brand-red cursor-pointer flex-shrink-0"
                            />
                            <span className="truncate">{label}</span>
                          </span>
                          <span className="text-[10px] font-medium text-gray-500 bg-gray-200/80 px-1.5 py-0.5 rounded-full flex-shrink-0">
                            {item.count}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            };

            return (
              <>
                {renderPriceFilter()}
                {renderBrandFilter()}
                {renderCheckboxGroup('Procesador', filterOptions.processors, 'processor_family')}
                {renderCheckboxGroup('Memoria RAM', filterOptions.ramOptions, 'ram_gb')}
                {renderCheckboxGroup('Almacenamiento', filterOptions.storageOptions, 'storage')}
                {renderCheckboxGroup('Pantalla', filterOptions.screenOptions, 'screen_range', 'range', 'range')}
                {renderCheckboxGroup('Tarjeta Gráfica', filterOptions.gpuOptions, 'tarjeta_grafica')}
                {renderCheckboxGroup('Teclado', filterOptions.keyboardOptions, 'teclado')}
                {renderCheckboxGroup('Sistema Operativo', filterOptions.osOptions, 'so')}
                {renderCheckboxGroup('Color', filterOptions.colorOptions, 'color')}
                {renderCheckboxGroup('Batería', filterOptions.batteryOptions, 'bateria')}
                {renderCheckboxGroup('Conectividad', filterOptions.connectivityOptions, 'conectividad')}
              </>
            );
          })()}
        </aside>

        {/* Product Grid & Backend Pagination */}
        <main className={`${desktopFiltersOpen ? 'lg:col-span-3' : 'lg:col-span-4'} space-y-6`}>
          {loading ? (
            <div className="space-y-6">
              {/* Centered Fluid Loading State Indicator */}
              <div className="bg-white p-8 sm:p-12 rounded-lg border border-gray-200 text-center py-10 flex flex-col items-center justify-center space-y-3 shadow-sm">
                <Loader2 className="w-10 h-10 text-brand-red animate-spin" />
                <p className="text-sm sm:text-base font-semibold text-gray-900">Cargando productos...</p>
                <p className="text-xs text-gray-500 font-medium">Buscando los mejores equipos disponibles en el catálogo</p>
              </div>

              {/* Grid of Skeleton Placeholder Cards */}
              <div className={`grid grid-cols-1 sm:grid-cols-2 ${desktopFiltersOpen ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-4 sm:gap-6`}>
                {[...Array(6)].map((_, i) => (
                  <div key={i} className="bg-gray-200/80 animate-pulse h-80 rounded-lg border border-gray-200" />
                ))}
              </div>
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white p-8 sm:p-12 rounded-lg border border-gray-200 text-center space-y-4 shadow-sm">
              <Search className="w-12 h-12 mx-auto text-gray-400" />
              <h3 className="text-lg sm:text-xl font-medium text-gray-800">
                {search ? `No se encontraron productos para "${search}"` : categoryId ? `No hay productos disponibles en esta categoría` : brandId ? `No hay productos de esta marca` : 'No se encontraron productos'}
              </h3>
              <p className="text-gray-500 text-xs sm:text-sm">
                No se encontraron productos que coincidan con los filtros seleccionados. Intenta ajustar o limpiar tu búsqueda.
              </p>
              <button
                onClick={clearFilters}
                className="bg-brand-red text-white font-medium px-6 py-2.5 rounded-md text-xs sm:text-sm hover:bg-brand-red-hover shadow active:scale-95 transition-all cursor-pointer"
              >
                Limpiar Filtros
              </button>
            </div>
          ) : (
            <>
              {/* Product Grid / List */}
              <div
                className={
                  viewMode === 'grid'
                    ? `grid grid-cols-1 sm:grid-cols-2 ${desktopFiltersOpen ? 'lg:grid-cols-3' : 'lg:grid-cols-4'} gap-4 sm:gap-6`
                    : 'space-y-4'
                }
              >
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination Controls Bar */}
              {totalPages > 1 && (
                <div className="mt-8 flex flex-col sm:flex-row items-center justify-between gap-4 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200 shadow-sm">
                  {/* Items Counter Info */}
                  <div className="text-xs font-medium text-gray-500 text-center sm:text-left">
                    Mostrando <span className="text-gray-900 font-semibold">{startIndex}</span> - <span className="text-gray-900 font-semibold">{endIndex}</span> de <span className="text-gray-900 font-semibold">{total}</span> productos
                  </div>

                  {/* Navigation Arrows & Number Buttons */}
                  <div className="flex items-center space-x-1.5 sm:space-x-2">
                    {/* Previous Button */}
                    <button
                      onClick={() => handlePageChange(safeCurrentPage - 1)}
                      disabled={safeCurrentPage === 1}
                      className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center space-x-1 transition-all ${
                        safeCurrentPage === 1
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-60'
                          : 'bg-gray-100 text-gray-700 hover:bg-brand-red hover:text-white shadow-sm active:scale-95 cursor-pointer'
                      }`}
                      aria-label="Página anterior"
                    >
                      <ChevronLeft className="w-4 h-4" />
                      <span className="hidden sm:inline">Anterior</span>
                    </button>

                    {/* Page Numbers */}
                    {getPageNumbers().map((pg, idx) => (
                      typeof pg === 'number' ? (
                        <button
                          key={idx}
                          onClick={() => handlePageChange(pg)}
                          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                            safeCurrentPage === pg
                              ? 'bg-brand-red text-white shadow-md shadow-brand-red/30 scale-105'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200 hover:text-gray-900'
                          }`}
                        >
                          {pg}
                        </button>
                      ) : (
                        <span key={idx} className="w-8 h-9 flex items-center justify-center text-xs font-medium text-gray-400">
                          ...
                        </span>
                      )
                    ))}

                    {/* Next Button */}
                    <button
                      onClick={() => handlePageChange(safeCurrentPage + 1)}
                      disabled={safeCurrentPage === totalPages}
                      className={`px-3 py-2 rounded-xl text-xs font-medium flex items-center space-x-1 transition-all ${
                        safeCurrentPage === totalPages
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed opacity-60'
                          : 'bg-gray-100 text-gray-700 hover:bg-brand-red hover:text-white shadow-sm active:scale-95 cursor-pointer'
                      }`}
                      aria-label="Página siguiente"
                    >
                      <span className="hidden sm:inline">Siguiente</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Items Per Page Dropdown */}
                  <div className="flex items-center space-x-2">
                    <span className="text-xs font-medium text-gray-500">Por página:</span>
                    <select
                      value={itemsPerPage}
                      onChange={(e) => handleItemsPerPageChange(Number(e.target.value))}
                      className="bg-gray-100 border border-gray-300 text-xs font-medium rounded-xl px-2.5 py-1.5 focus:ring-2 focus:ring-brand-red text-gray-800 cursor-pointer"
                    >
                      <option value={12}>12</option>
                      <option value={24}>24</option>
                      <option value={48}>48</option>
                    </select>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
