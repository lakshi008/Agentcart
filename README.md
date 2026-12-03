# AgentCart

AgentCart is an AI-powered conversational shopping assistant. Users can search for products, ask questions about them, get personalized recommendations, manage their cart and complete purchases through Razorpay, all in natural language.

---

## Features

- **Conversational search:** Find products by describing what you need in plain language
- **Product information:** Ask about specifications, pricing, ratings and more
- **Smart recommendations:** Products are ranked by relevance, preferences, ratings and value
- **Cart management:** Add, remove and review items through chat
- **Spending policies:** Purchases are checked against budget rules before checkout
- **Secure payments:** Integrated Razorpay checkout

## Tech Stack

| Category        | Technologies                     |
|-----------------|----------------------------------|
| Frontend        | Next.js, React, TypeScript       |
| Styling         | Tailwind CSS                     |
| AI              | Groq API                         |
| Payments        | Razorpay                         |
| Product data    | JSON-based product catalog       |
| Data processing | Python, KaggleHub                |
| UI and motion   | Framer Motion, Lucide React      |

## Dataset

AgentCart uses the [Amazon Products Dataset 2023](https://www.kaggle.com/datasets/lokeshparab/amazon-products-dataset) from Kaggle (`lokeshparab/amazon-products-dataset`).

The dataset includes product names, categories, subcategories, prices, ratings, rating counts, images and product links. It is processed with Python into a normalized JSON catalog that powers search, recommendations and shopping.

## System Workflow

```
User Query
    |
    v
Intent Detection
    |
    v
Product Information / Shopping Request
    |
    v
Catalog Retrieval
    |
    v
Hard Filtering
(Category, Product Type, Budget, Availability)
    |
    v
Product Ranking
(Relevance, Preferences, Rating, Value)
    |
    v
Recommendation
    |
    v
Cart Management
    |
    v
Spending Policy / Approval
    |
    v
Razorpay Checkout
```

## How It Works

1. **Understand the request:** The user chats with AgentCart in natural language, and the system works out what they want and any requirements they mention.
2. **Retrieve products:** Matching products are pulled from the catalog.
3. **Apply hard filters:** Strict constraints such as category, product type, budget and availability are applied first, so results never break the user's requirements.
4. **Rank results:** Remaining products are scored on relevance, user preferences, ratings and value for money.
5. **Recommend:** The best options are shown to the user with key details.
6. **Manage the cart:** The user can add, remove or update items through conversation.
7. **Check spending policy:** Before purchase, the cart is checked against spending rules and needs approval if required.
8. **Check out:** Approved purchases go to Razorpay for secure payment.

## Getting Started

### Prerequisites

- Node.js 18 or later
- Python 3.8 or later (for dataset processing)
- A Groq API key
- Razorpay API keys (test mode is fine for development)

### Installation

1. Clone the repository:

   ```bash
   git clone https://github.com/lakshi008/agentcart.git
   cd agentcart
   ```

2. Install the dependencies:

   ```bash
   npm install
   ```

3. Create a `.env.local` file in the project root:

   ```env
   GROQ_API_KEY=your_groq_api_key
   RAZORPAY_KEY_ID=your_razorpay_key_id
   RAZORPAY_KEY_SECRET=your_razorpay_key_secret
   NEXT_PUBLIC_RAZORPAY_KEY_ID=your_razorpay_key_id
   ```

4. (Optional) Rebuild the product catalog from the dataset:

   ```bash
   pip install kagglehub pandas
   python scripts/process_dataset.py
   ```

5. Start the development server:

   ```bash
   npm run dev
   ```

6. Open `http://localhost:3000` in your browser.

## Example Queries

- "Show me wireless earbuds under 2000 rupees"
- "What are the best-rated running shoes?"
- "Tell me more about the second option"
- "Add it to my cart"
- "Check out"

## Future Improvements

- User accounts and order history
- Personalized recommendations based on past purchases
- Price comparison across sellers
- Voice-based shopping
- Multi-language support

## License

This project is licensed under the MIT License.
