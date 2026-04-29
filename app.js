angular.module('calorieApp', ['ngRoute', 'calorieAppServices'])

.config(['$routeProvider', function($routeProvider) {
    $routeProvider
        .when('/login', {
            templateUrl: 'templates/login.html',
            controller: 'AuthController'
        })
        .when('/signup', {
            templateUrl: 'templates/signup.html',
            controller: 'AuthController'
        })
        .when('/dashboard', {
            templateUrl: 'templates/dashboard.html',
            controller: 'DashboardController',
            resolve: {
                auth: function($location, AuthService) {
                    if (!AuthService.isAuthenticated()) {
                        $location.path('/login');
                    }
                }
            }
        })
        .when('/add-entry', {
            templateUrl: 'templates/add-entry.html',
            controller: 'EntryController',
            resolve: {
                auth: function($location, AuthService) {
                    if (!AuthService.isAuthenticated()) {
                        $location.path('/login');
                    }
                }
            }
        })
        .otherwise({
            redirectTo: '/dashboard'
        });
}])

.run(['$rootScope', '$location', 'AuthService', function($rootScope, $location, AuthService) {
    $rootScope.$on('$routeChangeStart', function(event, next, current) {
        if (next.$$route && next.$$route.originalPath !== '/login' && next.$$route.originalPath !== '/signup') {
            if (!AuthService.isAuthenticated()) {
                $location.path('/login');
            }
        } else if (next.$$route && (next.$$route.originalPath === '/login' || next.$$route.originalPath === '/signup')) {
            if (AuthService.isAuthenticated()) {
                $location.path('/dashboard');
            }
        }
    });
}])

.controller('AuthController', ['$scope', '$location', 'AuthService', function($scope, $location, AuthService) {
    $scope.user = {};
    $scope.error = null;

    $scope.login = function() {
        if (AuthService.login($scope.user.email, $scope.user.password)) {
            $location.path('/dashboard');
        } else {
            $scope.error = "Invalid email or password.";
        }
    };

    $scope.signup = function() {
        if ($scope.user.password !== $scope.user.confirmPassword) {
            $scope.error = "Passwords do not match.";
            return;
        }
        
        const success = AuthService.signup({
            name: $scope.user.name,
            email: $scope.user.email,
            password: $scope.user.password,
            age: $scope.user.age,
            gender: $scope.user.gender,
            height: $scope.user.height,
            weight: $scope.user.weight
        });

        if (success) {
            $location.path('/dashboard');
        } else {
            $scope.error = "Email already in use.";
        }
    };
}])

.controller('DashboardController', ['$scope', '$location', '$timeout', 'AuthService', 'StorageService', function($scope, $location, $timeout, AuthService, StorageService) {
    $scope.user = AuthService.getCurrentUser();
    $scope.logs = StorageService.getLogsForToday();
    $scope.totalCalories = $scope.logs.reduce((sum, log) => sum + log.calories, 0);

    $scope.logout = function() {
        AuthService.logout();
        $location.path('/login');
    };

    $scope.formatTime = function(isoString) {
        const date = new Date(isoString);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    // Initialize Chart
    $timeout(function() {
        const chartData = StorageService.getDailyTotalsLast7Days();
        const ctx = document.getElementById('weeklyChart');
        if (ctx) {
            new Chart(ctx, {
                type: 'bar',
                data: {
                    labels: chartData.labels,
                    datasets: [{
                        label: 'Calories',
                        data: chartData.data,
                        backgroundColor: 'rgba(255, 255, 255, 0.8)',
                        borderRadius: 4,
                        barThickness: 12
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: function(context) { return context.raw + ' cal'; }
                            }
                        }
                    },
                    scales: {
                        x: {
                            grid: { display: false, drawBorder: false },
                            ticks: { color: 'rgba(255, 255, 255, 0.8)', font: { size: 10 } }
                        },
                        y: {
                            display: false,
                            grid: { display: false },
                            beginAtZero: true
                        }
                    }
                }
            });
        }
    });
}])

.controller('EntryController', ['$scope', '$location', 'AIService', 'StorageService', function($scope, $location, AIService, StorageService) {
    $scope.isProcessing = false;
    $scope.imagePreview = null;
    $scope.aiResult = null;
    $scope.manualInput = "";
    $scope.finalCalories = 0;
    $scope.calorieDetails = "";

    $scope.goBack = function() {
        $location.path('/dashboard');
    };

    $scope.triggerFileInput = function() {
        document.getElementById('cameraInput').click();
    };

    $scope.onFileSelected = function(element) {
        if (element.files && element.files[0]) {
            const file = element.files[0];
            const reader = new FileReader();
            
            reader.onload = function(e) {
                $scope.$apply(function() {
                    $scope.imagePreview = e.target.result;
                    $scope.processImage(file);
                });
            };
            
            reader.readAsDataURL(file);
        }
    };

    // Attach to scope for the vanilla JS onChange event
    window.onFileSelected = function(element) {
        // Find scope and trigger update
        const scope = angular.element(element).scope();
        scope.onFileSelected(element);
    };

    $scope.processImage = function(file) {
        $scope.isProcessing = true;
        $scope.aiResult = null;
        
        AIService.detectFoodFromImage(file).then(function(result) {
            $scope.aiResult = result;
            $scope.updateCalories();
            $scope.isProcessing = false;
        });
    };

    $scope.updateCalories = function() {
        if ($scope.aiResult) {
            const calc = AIService.calculateTotalCalories($scope.aiResult, $scope.manualInput);
            $scope.finalCalories = calc.total;
            $scope.calorieDetails = calc.details;
        }
    };

    $scope.saveEntry = function() {
        if (!$scope.aiResult) return;
        
        StorageService.addLog({
            foodName: $scope.aiResult.name,
            manualInput: $scope.manualInput,
            calories: $scope.finalCalories,
            details: $scope.calorieDetails,
            confidence: $scope.aiResult.confidenceScore
        });
        
        $location.path('/dashboard');
    };
}]);
