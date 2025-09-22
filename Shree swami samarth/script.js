let db;
let tempInvoice = [];

// IndexedDB setup
const request = indexedDB.open("SwamiBookstore", 5);

request.onupgradeneeded = function (event) {
  db = event.target.result;
  if (!db.objectStoreNames.contains("books")) {
    const bookStore = db.createObjectStore("books", { keyPath: "id", autoIncrement: true });
    bookStore.createIndex("title", "title", { unique: false });
  }
  if (!db.objectStoreNames.contains("sales")) {
    const salesStore = db.createObjectStore("sales", { keyPath: "id", autoIncrement: true });
    salesStore.createIndex("bookId", "bookId", { unique: false });
  }
};

request.onsuccess = function (event) {
  db = event.target.result;
  loadBooks();
  updateInvoice();
};

// Add new book
document.getElementById("bookForm").addEventListener("submit", function(e){
  e.preventDefault();
  let title = document.getElementById("title").value.trim();
  let price = parseFloat(document.getElementById("price").value);
  let quantity = parseInt(document.getElementById("quantity").value);
  let image = document.getElementById("image").value.trim() || null;
  let addedAt = new Date().toLocaleString();

  if(!title || isNaN(price) || isNaN(quantity)){
    alert("Please fill all required fields correctly.");
    return;
  }

  const tx = db.transaction("books","readwrite");
  const store = tx.objectStore("books");
  store.add({title, price, quantity, image, addedAt});
  tx.oncomplete = () => {
    loadBooks();
    document.getElementById("bookForm").reset();
  };
});

// Add quantity to existing book
document.getElementById("updateQtyForm").addEventListener("submit", function(e){
  e.preventDefault();
  let title = document.getElementById("updateTitle").value.trim();
  let qtyToAdd = parseInt(document.getElementById("updateQty").value);
  if(!title || isNaN(qtyToAdd)){
    alert("Enter valid title and quantity");
    return;
  }

  const tx = db.transaction("books","readwrite");
  const store = tx.objectStore("books");
  const index = store.index("title");
  index.get(title).onsuccess = function(event){
    let book = event.target.result;
    if(book){
      book.quantity += qtyToAdd;
      store.put(book);
      tx.oncomplete = () => {
        loadBooks();
        document.getElementById("updateQtyForm").reset();
      }
    } else alert("Book not found!");
  };
});

// Load books
function loadBooks(){
  const tx = db.transaction("books","readonly");
  const store = tx.objectStore("books");
  store.getAll().onsuccess = function(event){
    const books = event.target.result;
    const tbody = document.querySelector("#bookTable tbody");
    tbody.innerHTML = "";
    books.forEach(book => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td>${book.image ? `<img src="${book.image}" width="50">` : ''}</td>
        <td>${book.title}</td>
        <td>₹${book.price}</td>
        <td>${book.quantity}</td>
        <td>${book.addedAt}</td>
        <td><button class="sell-btn" onclick="sellBook(${book.id})">Sell</button></td>
        <td><button class="delete-btn" onclick="deleteBook(${book.id})">Delete</button></td>
      `;
      tbody.appendChild(tr);
    });
  };
}

// Sell book
function sellBook(id){
  let qty = prompt("Enter quantity to sell:");
  if(!qty || isNaN(qty)) return;
  qty = parseInt(qty);

  const tx = db.transaction(["books","sales"],"readwrite");
  const bookStore = tx.objectStore("books");
  const salesStore = tx.objectStore("sales");

  bookStore.get(id).onsuccess = function(event){
    let book = event.target.result;
    if(!book) return;
    if(book.quantity < qty){
      alert("Not enough stock!");
      return;
    }
    book.quantity -= qty;
    bookStore.put(book);

    let totalPrice = qty * book.price;
    salesStore.add({bookId: id, title: book.title, qty, totalPrice, soldAt: new Date().toLocaleString()});

    tempInvoice.push({title: book.title, qty, price: book.price, total: totalPrice});
    tx.oncomplete = () => {
      loadBooks();
      updateInvoice();
    };
  }
}

// Update temporary invoice table
function updateInvoice(){
  const tbody = document.querySelector("#tempInvoiceTable tbody");
  tbody.innerHTML = "";
  let totalBill = 0;
  tempInvoice.forEach(item=>{
    totalBill += item.total;
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${item.title}</td><td>${item.qty}</td><td>₹${item.price}</td><td>₹${item.total}</td>`;
    tbody.appendChild(tr);
  });
  document.getElementById("totalBill").innerText = totalBill;
}

// Clear temporary invoice
function clearInvoice(){
  tempInvoice = [];
  updateInvoice();
  document.getElementById("cashResult").innerText = "";
}

// Delete book
function deleteBook(id){
  const tx = db.transaction("books","readwrite");
  const store = tx.objectStore("books");
  store.delete(id);
  tx.oncomplete = () => loadBooks();
}

// Process payment
function processPayment(){
  const cash = parseFloat(document.getElementById("cashGiven").value);
  const total = tempInvoice.reduce((sum,i)=>sum+i.total,0);
  if(isNaN(cash)){
    alert("Enter valid cash amount");
    return;
  }
  let result = "";
  if(cash > total) result = `Return ₹${cash-total} to customer.`;
  else if(cash < total) result = `Customer still owes ₹${total-cash}.`;
  else result = "Cash exact. No change.";
  document.getElementById("cashResult").innerText = result;
}
