export default function StoreLoading() {
  return (
    <div className="shop-loading" aria-busy="true">
      <div className="shop-loading-bar" />
      <div className="shop-loading-cover" />
      <div className="shop-loading-products">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    </div>
  );
}
