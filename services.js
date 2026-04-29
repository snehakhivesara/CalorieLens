// Initialize module without dependencies for services
angular.module('calorieAppServices', [])

.factory('AuthService', function() {
    return {
        login: function(email, password) {
            // Mock login - in a real app, verify against stored users
            const users = JSON.parse(localStorage.getItem('calorielens_users')) || [];
            const user = users.find(u => u.email === email && u.password === password);
            if (user) {
                localStorage.setItem('calorielens_currentUser', JSON.stringify(user));
                return true;
            }
            return false;
        },
        signup: function(userData) {
            const users = JSON.parse(localStorage.getItem('calorielens_users')) || [];
            // Check if user exists
            if (users.find(u => u.email === userData.email)) {
                return false; // Email already taken
            }
            users.push(userData);
            localStorage.setItem('calorielens_users', JSON.stringify(users));
            localStorage.setItem('calorielens_currentUser', JSON.stringify(userData));
            return true;
        },
        logout: function() {
            localStorage.removeItem('calorielens_currentUser');
        },
        getCurrentUser: function() {
            const user = localStorage.getItem('calorielens_currentUser');
            return user ? JSON.parse(user) : null;
        },
        isAuthenticated: function() {
            return localStorage.getItem('calorielens_currentUser') !== null;
        }
    };
})

.factory('StorageService', function() {
    const LOGS_KEY = 'calorielens_logs';

    return {
        getLogs: function() {
            const logs = localStorage.getItem(LOGS_KEY);
            return logs ? JSON.parse(logs) : [];
        },
        getLogsForToday: function() {
            const logs = this.getLogs();
            const today = new Date().toDateString();
            return logs.filter(log => new Date(log.timestamp).toDateString() === today);
        },
        addLog: function(entry) {
            const logs = this.getLogs();
            logs.push({
                ...entry,
                id: Date.now(),
                timestamp: new Date().toISOString()
            });
            localStorage.setItem(LOGS_KEY, JSON.stringify(logs));
        },
        getDailyTotalsLast7Days: function() {
            const logs = this.getLogs();
            const totals = [];
            const labels = [];
            
            for (let i = 6; i >= 0; i--) {
                const date = new Date();
                date.setDate(date.getDate() - i);
                const dateString = date.toDateString();
                
                const dayLogs = logs.filter(log => new Date(log.timestamp).toDateString() === dateString);
                const totalCalories = dayLogs.reduce((sum, log) => sum + log.calories, 0);
                
                // Format label (e.g., "Mon")
                labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
                totals.push(totalCalories);
            }
            
            return { labels, data: totals };
        }
    };
})

.factory('AIService', ['$q', '$timeout', function($q, $timeout) {
    // Mock database of foods and their base calories
    const foodDatabase = [
        { name: "Tea", calories: 50 },
        { name: "Coffee", calories: 10 },
        { name: "Sandwich", calories: 250 },
        { name: "Apple", calories: 95 },
        { name: "Banana", calories: 105 },
        { name: "Pizza Slice", calories: 285 },
        { name: "Salad", calories: 150 },
        { name: "Burger", calories: 450 },
        { name: "Pasta", calories: 350 },
        { name: "Rice Bowl", calories: 400 }
    ];

    // Mock ingredients/modifiers
    const modifiers = [
        { keyword: "sugar", addCalories: 16 }, // per tsp/cube roughly
        { keyword: "butter", addCalories: 100 },
        { keyword: "milk", addCalories: 40 },
        { keyword: "cheese", addCalories: 110 },
        { keyword: "egg", addCalories: 70 },
        { keyword: "chicken", addCalories: 150 }
    ];

    return {
        detectFoodFromImage: function(imageFileOrData) {
            const deferred = $q.defer();
            
            // Simulate API latency (1.5 - 3 seconds)
            const delay = Math.floor(Math.random() * 1500) + 1500;
            
            $timeout(function() {
                // Randomly select a food item
                const randomFood = foodDatabase[Math.floor(Math.random() * foodDatabase.length)];
                // Generate a random confidence score between 75% and 99%
                const confidence = Math.floor(Math.random() * 24) + 75;
                
                deferred.resolve({
                    name: randomFood.name,
                    baseCalories: randomFood.calories,
                    confidenceScore: confidence
                });
            }, delay);
            
            return deferred.promise;
        },
        
        calculateTotalCalories: function(baseFood, manualInput) {
            let total = baseFood.baseCalories || 0;
            const matchDetails = [];
            let processedInput = manualInput ? manualInput.toLowerCase() : "";
            
            if (processedInput) {
                // Simple keyword matching for MVP
                modifiers.forEach(mod => {
                    if (processedInput.includes(mod.keyword)) {
                        // Very basic natural language extraction: look for numbers before the keyword
                        // This is extremely simplified for the MVP
                        const regex = new RegExp(`(\\d+)\\s*(?:tbsp|tsp|cup|slice|piece)?s?\\s*${mod.keyword}`, 'i');
                        const match = processedInput.match(regex);
                        
                        let multiplier = 1;
                        if (match && match[1]) {
                            multiplier = parseInt(match[1], 10);
                        } else if (processedInput.includes(`extra ${mod.keyword}`) || processedInput.includes(`double ${mod.keyword}`)) {
                            multiplier = 2;
                        }

                        const addedCals = mod.addCalories * multiplier;
                        total += addedCals;
                        matchDetails.push(`${multiplier}x ${mod.keyword} (+${addedCals} cal)`);
                    }
                });
            }
            
            return {
                total: total,
                details: matchDetails.length > 0 ? matchDetails.join(', ') : "Base item only"
            };
        }
    };
}]);
