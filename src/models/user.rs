use laravel::auth::{Access, Authenticatable, RememberToken, policy};
use laravel::hash::PasswordHash;
use laravel::model::{Faker, IntoCreate, create, factory, model};
use laravel::prelude::*;
use laravel::time::Timestamp;
use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize, Enum)]
#[serde(rename_all = "snake_case")]
pub enum Role {
    Owner,
    Staff,
}

#[model]
#[derive(Authenticatable)]
pub struct User {
    pub id: i64,
    pub name: String,
    pub email: String,
    pub email_verified_at: Option<Timestamp>,
    #[serde(skip)]
    pub password: PasswordHash,
    #[serde(skip)]
    pub remember_token: Option<RememberToken>,
    #[default]
    pub role: Role,
    pub created_at: Timestamp,
    pub updated_at: Timestamp,
}

#[factory(User)]
pub struct UserFactory;

impl UserFactory {
    fn definition(fake: &mut Faker) -> impl IntoCreate<User> {
        create!(User {
            name: fake.name(),
            email: fake.unique().email(),
            email_verified_at: laravel::now(),
            password: "password",
        })
    }

    pub fn unverified(self) -> Self {
        self.state(|user, _| user.email_verified_at(None::<Timestamp>))
    }

    pub fn owner(self) -> Self {
        self.state(|user, _| user.role(Role::Owner))
    }

    pub fn staff(self) -> Self {
        self.state(|user, _| user.role(Role::Staff))
    }
}

/// Every `/admin` ability requires the clinic owner role. Authorization is
/// re-checked server-side on each request; the frontend never grants authority.
pub struct AdminPolicy;

#[policy]
impl AdminPolicy {
    pub fn view_dashboard(user: &User) -> Access {
        Self::owner(user)
    }

    pub fn manage_services(user: &User) -> Access {
        Self::owner(user)
    }

    pub fn manage_appointments(user: &User) -> Access {
        Self::owner(user)
    }

    pub fn manage_providers(user: &User) -> Access {
        Self::owner(user)
    }

    pub fn manage_schedule(user: &User) -> Access {
        Self::owner(user)
    }
}

impl AdminPolicy {
    fn owner(user: &User) -> Access {
        if user.role == Role::Owner {
            Access::allow()
        } else {
            Access::deny("Only the clinic owner can access the admin dashboard.")
        }
    }
}
