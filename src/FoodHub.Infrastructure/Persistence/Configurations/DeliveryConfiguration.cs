using FoodHub.Domain;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace FoodHub.Infrastructure.Persistence.Configurations;

public class DeliveryConfiguration : IEntityTypeConfiguration<Delivery>
{
    public void Configure(EntityTypeBuilder<Delivery> b)
    {
        b.ToTable("deliveries");
        b.HasKey(x => x.Id);

        b.HasIndex(x => x.OrderId).IsUnique();
        b.HasIndex(x => x.ShipperId);

        b.HasOne<Order>().WithOne().HasForeignKey<Delivery>(x => x.OrderId).OnDelete(DeleteBehavior.Cascade);
        b.HasOne<Shipper>().WithMany().HasForeignKey(x => x.ShipperId).OnDelete(DeleteBehavior.Restrict);

        b.OwnsOne(x => x.Code, code =>
        {
            code.ToTable("delivery_codes");
            code.WithOwner().HasForeignKey("DeliveryId");
            code.HasKey(c => c.Id);
            code.Property(c => c.Id).ValueGeneratedNever();

            code.Property(c => c.CodeHash).HasMaxLength(128).IsRequired();
            code.Property(c => c.Salt).HasMaxLength(64).IsRequired();
            code.Property(c => c.ProtectedCode).HasMaxLength(512);
            code.Property(c => c.CreatedAtUtc).IsRequired();
            code.Property(c => c.ExpiresAtUtc).IsRequired();
            code.Property(c => c.FailedAttempts).IsRequired();
            code.Property(c => c.IsLocked).IsRequired();
            code.Ignore(c => c.IsUsed);
        });
    }
}
