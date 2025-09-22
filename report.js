let db;
const request = indexedDB.open("SwamiBookstore", 2);

request.onsuccess = function (event) {
  db = event.target.result;
  loadReport();
};

function loadReport() {
  let txBooks = db.transaction("books", "readonly");
  let bookStore = txBooks.objectStore("books");
  let reqBooks = bookStore.getAll();

  let txSales = db.transaction("sales", "readonly");
  let salesStore = txSales.objectStore("sales");
  let reqSales = salesStore.getAll();

  Promise.all([
    new Promise(resolve => reqBooks.onsuccess = () => resolve(reqBooks.result)),
    new Promise(resolve => reqSales.onsuccess = () => resolve(reqSales.result))
  ]).then(([books, sales]) => {
    let totalStock = books.reduce((sum, b) => sum + b.quantity, 0);
    let totalSold = sales.reduce((sum, s) => sum + s.qty, 0);

    let container = document.getElementById("reportContainer");
    container.innerHTML = `
      <h3>Total Books Left in Stock: ${totalStock}</h3>
      <h3>Total Books Sold: ${totalSold}</h3>
    `;
  });
}
