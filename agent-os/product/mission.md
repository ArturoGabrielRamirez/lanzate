# Product Mission

## Pitch
Lanzate is a multi-tenant e-commerce SaaS platform that helps small-to-medium businesses establish and manage their online presence by providing a complete, customizable storefront with integrated inventory, orders, and analytics - all accessible through their own branded subdomain. With mobile-first POS capabilities, Lanzate works as a reliable cash register even during power outages, using phone cameras to scan barcodes and QR codes.

## Users

### Primary Customers
- **Small Business Owners**: Entrepreneurs and local businesses looking to expand into e-commerce without technical complexity or high costs
- **Growing Retailers**: Established brick-and-mortar stores wanting to add online sales channels while maintaining multi-branch operations
- **Service Providers**: Businesses that need both online ordering and walk-in customer management with reliable POS functionality

### User Personas

**Maria, the Store Owner** (30-50 years old)
- **Role:** Small business owner/manager
- **Context:** Runs a boutique or specialty retail business with 1-3 physical locations
- **Pain Points:** Needs online presence but can't afford custom development; struggles to manage inventory across locations; lacks visibility into sales performance; worried about losing sales during power outages
- **Goals:** Launch online store quickly, manage products and orders efficiently, understand customer behavior, grow revenue, never miss a sale

**Carlos, the Store Employee** (20-35 years old)
- **Role:** Store manager or sales associate
- **Context:** Handles day-to-day operations including order fulfillment, customer service, inventory management
- **Pain Points:** Needs to process both online and walk-in orders; communicate with customers about order status; track inventory in real-time; continue working during technical issues
- **Goals:** Process orders efficiently, provide excellent customer service, maintain accurate inventory, serve customers reliably

**Sofia, the Customer** (18-45 years old)
- **Role:** Online shopper
- **Context:** Looking to purchase from local or specialty businesses
- **Pain Points:** Wants to browse products easily, track orders, communicate with store about purchases
- **Goals:** Find products quickly, complete checkout smoothly, receive orders on time, get support when needed

## The Problem

### Fragmented E-commerce Solutions
Small-to-medium businesses face a difficult choice: either pay for expensive custom development or settle for generic, one-size-fits-all platforms that don't meet their specific needs. Most solutions lack proper multi-branch support, making it difficult for growing businesses to manage multiple locations. Additionally, businesses struggle to maintain a consistent brand experience when their online store looks identical to thousands of other merchants on the same platform.

**Our Solution:** Lanzate provides an affordable, feature-rich platform that gives each merchant their own branded subdomain and customizable storefront, while offering enterprise-level features like multi-branch management, employee roles, real-time analytics, and integrated payment processing.

### Disconnected Sales Channels
Businesses with both online and physical locations often use separate systems for e-commerce and in-store sales, leading to inventory discrepancies, order confusion, and poor customer experience. Walk-in customers and online shoppers are tracked differently, making it impossible to get a unified view of the business.

**Our Solution:** Lanzate unifies online and walk-in sales in a single platform, allowing employees to process both types of orders, maintain synchronized inventory across branches, and view comprehensive analytics that span all sales channels.

### Unreliable POS Systems
Traditional cash registers and POS systems fail during power outages, forcing businesses to either lose sales or resort to manual paper-based transactions that create reconciliation nightmares. Expensive POS hardware with barcode scanners adds significant upfront costs for small businesses.

**Our Solution:** Lanzate works as a mobile-first POS system that runs on employees' phones, using the device camera to scan barcodes and QR codes. This eliminates the need for dedicated hardware and ensures business continuity even during power outages, as long as staff have charged mobile devices.

## Differentiators

### Custom Branded Subdomains
Unlike marketplace platforms where all stores look similar, we provide each merchant with their own subdomain (e.g., merchant.lanzate.com) and customizable styling. This creates a unique brand identity while maintaining the simplicity and affordability of a SaaS solution.

### Unified Multi-Channel Commerce
Unlike single-channel platforms, Lanzate seamlessly integrates online ordering with walk-in sales and multi-branch management. This results in accurate inventory across all locations, streamlined order processing, and comprehensive analytics that reflect the entire business.

### Mobile-First POS with Camera Scanning
Unlike traditional POS systems that require expensive hardware, Lanzate turns any smartphone into a fully functional cash register. Camera-based barcode and QR code scanning eliminates the need for dedicated scanners, while offline-capable mobile access ensures sales continue even during power outages (phase 1 built: installable PWA, POS, cash shifts and both home screens open without a connection; device testing pending, see `agent-os/audits/offline-pwa.md`).

### Built for Growth
While simple enough for a single-store owner, Lanzate scales to support multiple branches, employee management with role-based permissions, and advanced analytics. Businesses don't need to migrate platforms as they grow.

### Localized Payment Integration
Native integration with MercadoPago provides seamless payment processing optimized for Latin American markets, with support for local payment methods and currencies that global platforms often overlook.

## Key Features

### Core Features
- **Custom Store Subdomains:** Each merchant gets their own branded URL with customizable styling and branding
- **Product Management:** Complete product catalog with variants, inventory tracking, and media management
- **Order Processing:** Unified system for both online checkout and walk-in orders
- **Multi-Branch Support:** Manage inventory and operations across multiple physical locations
- **Payment Integration:** Built-in MercadoPago integration for seamless transactions

### Mobile POS Features
- **Camera Barcode Scanning:** Use phone cameras to scan product barcodes and QR codes for quick checkout
- **Offline-Capable POS:** Process walk-in sales on mobile devices even during power outages. Done in phase 1 (POS, cash shifts and home screens; device testing pending). Later phases (new-version notice, offline reading and writing of the rest of the admin) in `agent-os/audits/offline-pwa.md`
- **Mobile-First Interface:** Optimized for smartphones and tablets, eliminating need for dedicated hardware

### Collaboration Features
- **Employee Management:** Add team members with role-based permissions for different access levels
- **Order Chat:** Real-time messaging between customers and store staff for order support
- **Customer Profiles:** Track customer purchase history and preferences

### Advanced Features
- **Analytics Dashboard:** Real-time insights into sales performance, top products, and category trends
- **Internationalization:** Multi-language support to serve diverse customer bases
- **Media Library:** Centralized management of product images and store assets
- **Activity Feed:** Track all store activities and employee actions in one place
